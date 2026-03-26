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

  const prompt = `You are a nutritionist and chef. Generate exactly ${mealsPerDay} recipes for a full day of meals.

CRITICAL CONSTRAINTS:
1. You may ONLY use ingredients from this exact list: ${ingredients.join(", ")}
2. Water is the ONLY additional ingredient allowed
3. Do NOT suggest any spices, oils, condiments, or other ingredients not in the list
4. Each recipe MUST use ONLY ingredients from the provided list (plus water)

The meals should be:
${mealTypes.map((type, i) => `- ${type}: approximately ${caloriesPerMeal[i]} calories`).join("\n")}

Total daily calories must sum to exactly ${dailyCalorieGoal} calories.

Return a JSON object with this exact structure:
{
  "recipes": [
    {
      "name": "Recipe Name",
      "mealType": "breakfast|lunch|dinner|snack",
      "calories": 450,
      "protein": 25.5,
      "carbs": 45.0,
      "fat": 12.3,
      "ingredients": [
        {"name": "ingredient from list", "amount": "100g"}
      ],
      "instructions": ["Step 1...", "Step 2..."],
      "prepTime": 10,
      "cookTime": 20
    }
  ],
  "totalCalories": ${dailyCalorieGoal}
}

Return ONLY valid JSON, no markdown or explanation.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [{ role: "user", content: prompt }],
    max_completion_tokens: 8192,
  });

  const content = completion.choices[0]?.message?.content ?? "";

  let parsed_json: any;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    parsed_json = JSON.parse(jsonMatch?.[0] ?? content);
  } catch {
    req.log.error({ content }, "Failed to parse AI response");
    res.status(500).json({ error: "Failed to parse AI response" });
    return;
  }

  res.json(parsed_json);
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
  const all = ["breakfast", "lunch", "dinner", "snack"];
  if (count === 1) return ["lunch"];
  if (count === 2) return ["breakfast", "dinner"];
  if (count === 3) return ["breakfast", "lunch", "dinner"];
  if (count === 4) return ["breakfast", "lunch", "snack", "dinner"];
  if (count === 5) return ["breakfast", "snack", "lunch", "snack", "dinner"];
  return ["breakfast", "snack", "lunch", "snack", "dinner", "snack"];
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
