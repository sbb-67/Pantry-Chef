import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Colors } from "@/constants/colors";
import { saveRecipe } from "@workspace/api-client-react";
import type { Recipe } from "@workspace/api-client-react";

const MEAL_COLORS: Record<string, string> = {
  breakfast: Colors.mealColors.breakfast,
  lunch: Colors.mealColors.lunch,
  dinner: Colors.mealColors.dinner,
  snack: Colors.mealColors.snack,
};

const MEAL_ICONS: Record<string, string> = {
  breakfast: "sunrise",
  lunch: "sun",
  dinner: "moon",
  snack: "coffee",
};

export default function GenerateScreen() {
  const insets = useSafeAreaInsets();
  const { data: rawData } = useLocalSearchParams<{ data: string }>();
  const queryClient = useQueryClient();
  const [savedIds, setSavedIds] = useState<Set<number>>({} as unknown as Set<number>);
  const [savedSet, setSavedSet] = useState<Set<string>>(new Set());

  const parsedData = React.useMemo(() => {
    try {
      return JSON.parse(rawData ?? "{}") as { recipes: Recipe[]; totalCalories: number };
    } catch {
      return { recipes: [], totalCalories: 0 };
    }
  }, [rawData]);

  const { recipes, totalCalories } = parsedData;

  const saveMutation = useMutation({
    mutationFn: (recipe: Recipe) =>
      saveRecipe({
        name: recipe.name,
        mealType: recipe.mealType,
        calories: recipe.calories,
        protein: recipe.protein,
        carbs: recipe.carbs,
        fat: recipe.fat,
        ingredients: recipe.ingredients,
        instructions: recipe.instructions,
        prepTime: recipe.prepTime,
        cookTime: recipe.cookTime,
      }),
    onSuccess: (_, recipe) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSavedSet((prev) => new Set([...prev, recipe.name]));
      queryClient.invalidateQueries({ queryKey: ["saved-recipes"] });
    },
    onError: () => {
      Alert.alert("Error", "Could not save recipe. Try again.");
    },
  });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  if (!recipes || recipes.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: topPadding }]}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={Colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.emptyState}>
          <Feather name="alert-circle" size={40} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No recipes generated</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.retryLink}>Go back and try again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.topBarCenter}>
          <Text style={styles.topBarTitle}>Your Meal Plan</Text>
          <Text style={styles.topBarSubtitle}>{totalCalories} kcal total</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.calorieBar}>
        <View style={styles.calorieBarFill} />
        <View style={styles.calorieSummary}>
          {recipes.map((r, i) => (
            <View key={i} style={[styles.caloriePill, { backgroundColor: MEAL_COLORS[r.mealType] ?? Colors.primary }]}>
              <Text style={styles.caloriePillText}>{r.calories}</Text>
            </View>
          ))}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {recipes.map((recipe, index) => (
          <RecipeCard
            key={index}
            recipe={recipe}
            isSaved={savedSet.has(recipe.name)}
            isSaving={saveMutation.isPending}
            onSave={() => saveMutation.mutate(recipe)}
            onPress={() =>
              router.push({
                pathname: "/recipe-detail",
                params: { recipe: JSON.stringify(recipe) },
              })
            }
          />
        ))}
      </ScrollView>
    </View>
  );
}

function RecipeCard({
  recipe,
  isSaved,
  isSaving,
  onSave,
  onPress,
}: {
  recipe: Recipe;
  isSaved: boolean;
  isSaving: boolean;
  onSave: () => void;
  onPress: () => void;
}) {
  const mealColor = MEAL_COLORS[recipe.mealType] ?? Colors.primary;
  const mealIcon = MEAL_ICONS[recipe.mealType] ?? "circle";

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={[styles.mealBadge, { backgroundColor: mealColor + "20" }]}>
          <Feather name={mealIcon as any} size={14} color={mealColor} />
          <Text style={[styles.mealBadgeText, { color: mealColor }]}>
            {recipe.mealType.charAt(0).toUpperCase() + recipe.mealType.slice(1)}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
          onPress={(e) => {
            e.stopPropagation();
            if (!isSaved) onSave();
          }}
          disabled={isSaved || isSaving}
        >
          <Feather
            name="heart"
            size={18}
            color={isSaved ? Colors.surface : Colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.recipeName}>{recipe.name}</Text>

      <View style={styles.macroRow}>
        <MacroChip label="Cal" value={recipe.calories.toString()} color={Colors.accent} />
        <MacroChip label="Protein" value={`${Math.round(recipe.protein)}g`} color={Colors.primary} />
        <MacroChip label="Carbs" value={`${Math.round(recipe.carbs)}g`} color="#5B6BE8" />
        <MacroChip label="Fat" value={`${Math.round(recipe.fat)}g`} color="#E57373" />
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.timeInfo}>
          <Feather name="clock" size={13} color={Colors.textMuted} />
          <Text style={styles.timeText}>
            {recipe.prepTime + recipe.cookTime} min
          </Text>
        </View>
        <View style={styles.ingredientCount}>
          <Text style={styles.ingredientCountText}>
            {recipe.ingredients.length} ingredients
          </Text>
          <Feather name="chevron-right" size={14} color={Colors.textMuted} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function MacroChip({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.macroChip}>
      <Text style={[styles.macroValue, { color }]}>{value}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  topBarCenter: {
    alignItems: "center",
  },
  topBarTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.text,
  },
  topBarSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textSecondary,
  },
  calorieBar: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  calorieBarFill: {},
  calorieSummary: {
    flexDirection: "row",
    gap: 8,
  },
  caloriePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  caloriePillText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.textInverse,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 14,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  mealBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  mealBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  saveBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  saveBtnActive: {
    backgroundColor: "#E53E3E",
    borderColor: "#E53E3E",
  },
  recipeName: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: Colors.text,
    marginBottom: 12,
  },
  macroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 12,
    padding: 12,
  },
  macroChip: {
    alignItems: "center",
  },
  macroValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
  macroLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  timeText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textMuted,
  },
  ingredientCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ingredientCountText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textMuted,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    color: Colors.textSecondary,
  },
  retryLink: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.primary,
  },
});
