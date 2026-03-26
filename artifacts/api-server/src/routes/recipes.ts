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

  const mealList = mealTypes.map((type, i) => `${type}: ${caloriesPerMeal[i]} kcal`).join(", ");
  const ingredientList = ingredients.join(", ");

  const prompt = `You are a recipe creator. Create ${mealsPerDay} meal recipes for one day.

Available ingredients (you may use any subset of these, plus water): ${ingredientList}

STRICT RULE: Each recipe must ONLY use ingredients from the available list above (water is always allowed). Do NOT add any other ingredients.

Meals to create: ${mealList}
Total daily calories: ${dailyCalorieGoal} kcal

Respond with ONLY valid JSON, no markdown, no explanation:
{"recipes":[{"name":"Recipe Name","mealType":"breakfast","calories":600,"protein":30,"carbs":70,"fat":15,"ingredients":[{"name":"chicken breast","amount":"150g"}],"instructions":["Step 1 description","Step 2 description"],"prepTime":10,"cookTime":20}],"totalCalories":${dailyCalorieGoal}}`;

  try {
    // Use streaming to keep the connection alive and avoid proxy timeouts
    const stream = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 8192,
      stream: true,
    });

    let fullContent = "";
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        fullContent += delta;
      }
    }

    let parsedJson: any;
    try {
      const stripped = fullContent
        .replace(/^```(?:json)?\s*/im, "")
        .replace(/\s*```\s*$/im, "")
        .trim();
      const jsonMatch = stripped.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch?.[0] ?? stripped;
      parsedJson = JSON.parse(jsonStr);
    } catch {
      req.log.error({ content: fullContent }, "Failed to parse AI response");
      res.status(500).json({ error: "Failed to parse AI response. Please try again." });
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
