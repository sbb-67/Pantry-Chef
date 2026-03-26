import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { recipesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import { z } from "zod";

const router: IRouter = Router();

const GenerateRequestSchema = z.object({
  ingredients: z.array(z.string()).min(1),
  dailyCalorieGoal: z.number().int().min(500).max(10000),
  mealsPerDay: z.number().int().min(1).max(6),
});

router.post("/recipes/generate", async (req, res) => {
  const parsed = GenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { ingredients, dailyCalorieGoal, mealsPerDay } = parsed.data;
  const mealTypes = getMealTypes(mealsPerDay);
  const caloriesPerMeal = distributeCalories(dailyCalorieGoal, mealsPerDay);

  const mealList = mealTypes.map((type, i) => `${type}:${caloriesPerMeal[i]}kcal`).join(", ");
  const ingredientList = ingredients.join(", ");

  const prompt = `Create ${mealsPerDay} recipes using ONLY these ingredients (plus water): ${ingredientList}.

Meals needed: ${mealList}
Total: ${dailyCalorieGoal} kcal

Rules:
- Use ONLY the listed ingredients and water. No exceptions.
- Each recipe calories must match the target.

Return ONLY this JSON (no markdown):
{"recipes":[{"name":"...","mealType":"breakfast|lunch|dinner|snack","calories":400,"protein":20,"carbs":50,"fat":10,"ingredients":[{"name":"egg","amount":"2 large"}],"instructions":["Step 1","Step 2"],"prepTime":5,"cookTime":15}],"totalCalories":${dailyCalorieGoal}}`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 4096,
    });

    const content = completion.choices[0]?.message?.content ?? "";

    let parsedJson: any;
    try {
      // Try to extract JSON from the response — handles markdown code fences and raw JSON
      const stripped = content
        .replace(/^```(?:json)?\s*/im, "")
        .replace(/\s*```\s*$/im, "")
        .trim();
      const jsonMatch = stripped.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch?.[0] ?? stripped;
      parsedJson = JSON.parse(jsonStr);
    } catch {
      req.log.error({ content }, "Failed to parse AI response");
      res.status(500).json({ error: "Failed to parse AI response. Try again." });
      return;
    }

    res.json(parsedJson);
  } catch (err: any) {
    req.log.error({ err }, "OpenAI call failed");
    res.status(500).json({ error: "AI generation failed. Please try again." });
  }
});

router.get("/recipes", async (req, res) => {
  const recipes = await db
    .select()
    .from(recipesTable)
    .orderBy(recipesTable.savedAt);
  res.json({ recipes: recipes.map(formatRecipe) });
});

router.post("/recipes/save", async (req, res) => {
  const body = req.body;
  const [saved] = await db
    .insert(recipesTable)
    .values({
      name: body.name,
      mealType: body.mealType,
      calories: body.calories,
      protein: body.protein,
      carbs: body.carbs,
      fat: body.fat,
      ingredients: body.ingredients,
      instructions: body.instructions,
      prepTime: body.prepTime,
      cookTime: body.cookTime,
    })
    .returning();
  res.json(formatRecipe(saved));
});

router.delete("/recipes/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await db.delete(recipesTable).where(eq(recipesTable.id, id));
  res.json({ success: true });
});

router.post("/recipes/:id/rate", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { rating } = req.body;
  const [updated] = await db
    .update(recipesTable)
    .set({ rating })
    .where(eq(recipesTable.id, id))
    .returning();
  res.json(formatRecipe(updated));
});

function getMealTypes(count: number): string[] {
  const all: Record<number, string[]> = {
    1: ["lunch"],
    2: ["breakfast", "dinner"],
    3: ["breakfast", "lunch", "dinner"],
    4: ["breakfast", "lunch", "snack", "dinner"],
    5: ["breakfast", "snack", "lunch", "snack", "dinner"],
    6: ["breakfast", "snack", "lunch", "snack", "dinner", "snack"],
  };
  return all[count] ?? all[3];
}

function distributeCalories(total: number, count: number): number[] {
  const weights: Record<number, number[]> = {
    1: [1],
    2: [0.35, 0.65],
    3: [0.3, 0.4, 0.3],
    4: [0.25, 0.35, 0.1, 0.3],
    5: [0.25, 0.1, 0.3, 0.1, 0.25],
    6: [0.2, 0.1, 0.25, 0.1, 0.25, 0.1],
  };
  const w = weights[count] ?? weights[3];
  return w.map((weight, i) => {
    if (i === w.length - 1) {
      const soFar = w.slice(0, i).reduce((acc, wt) => acc + Math.round(total * wt), 0);
      return total - soFar;
    }
    return Math.round(total * weight);
  });
}

function formatRecipe(r: any) {
  return {
    id: r.id,
    name: r.name,
    mealType: r.mealType,
    calories: r.calories,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    ingredients: r.ingredients,
    instructions: r.instructions,
    prepTime: r.prepTime,
    cookTime: r.cookTime,
    rating: r.rating ?? null,
    savedAt: r.savedAt?.toISOString?.() ?? r.savedAt,
  };
}

export default router;
