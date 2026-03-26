import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { Colors } from "@/constants/colors";
import type { Recipe } from "@workspace/api-client-react";

const MEAL_COLORS: Record<string, string> = {
  breakfast: Colors.mealColors.breakfast,
  lunch: Colors.mealColors.lunch,
  dinner: Colors.mealColors.dinner,
  snack: Colors.mealColors.snack,
};

export default function RecipeDetailScreen() {
  const insets = useSafeAreaInsets();
  const { recipe: rawRecipe } = useLocalSearchParams<{ recipe: string }>();

  const recipe = React.useMemo(() => {
    try {
      return JSON.parse(rawRecipe ?? "{}") as Recipe & { rating?: number; savedAt?: string };
    } catch {
      return null;
    }
  }, [rawRecipe]);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  if (!recipe) {
    return (
      <View style={[styles.container, { paddingTop: topPadding }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Recipe not found</Text>
        </View>
      </View>
    );
  }

  const mealColor = MEAL_COLORS[recipe.mealType] ?? Colors.primary;
  const totalTime = recipe.prepTime + recipe.cookTime;

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mealBadge, { backgroundColor: mealColor + "20" }]}>
          <Text style={[styles.mealBadgeText, { color: mealColor }]}>
            {recipe.mealType.charAt(0).toUpperCase() + recipe.mealType.slice(1)}
          </Text>
        </View>

        <Text style={styles.recipeName}>{recipe.name}</Text>

        <View style={styles.timeRow}>
          <View style={styles.timeItem}>
            <Feather name="scissors" size={16} color={Colors.textMuted} />
            <Text style={styles.timeLabel}>Prep</Text>
            <Text style={styles.timeValue}>{recipe.prepTime}m</Text>
          </View>
          <View style={styles.timeDivider} />
          <View style={styles.timeItem}>
            <Feather name="thermometer" size={16} color={Colors.textMuted} />
            <Text style={styles.timeLabel}>Cook</Text>
            <Text style={styles.timeValue}>{recipe.cookTime}m</Text>
          </View>
          <View style={styles.timeDivider} />
          <View style={styles.timeItem}>
            <Feather name="clock" size={16} color={Colors.textMuted} />
            <Text style={styles.timeLabel}>Total</Text>
            <Text style={styles.timeValue}>{totalTime}m</Text>
          </View>
        </View>

        <View style={styles.macroCard}>
          <Text style={styles.sectionTitle}>Nutrition</Text>
          <View style={styles.macroGrid}>
            <MacroBlock label="Calories" value={recipe.calories.toString()} unit="kcal" color={Colors.accent} />
            <MacroBlock label="Protein" value={recipe.protein.toFixed(1)} unit="g" color={Colors.primary} />
            <MacroBlock label="Carbs" value={recipe.carbs.toFixed(1)} unit="g" color="#5B6BE8" />
            <MacroBlock label="Fat" value={recipe.fat.toFixed(1)} unit="g" color="#E57373" />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ingredients</Text>
          <View style={styles.ingredientList}>
            {recipe.ingredients.map((ing, i) => (
              <View key={i} style={styles.ingredientRow}>
                <View style={[styles.ingredientDot, { backgroundColor: mealColor }]} />
                <Text style={styles.ingredientName}>{ing.name}</Text>
                <Text style={styles.ingredientAmount}>{ing.amount}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          <View style={styles.instructionList}>
            {recipe.instructions.map((step, i) => (
              <View key={i} style={styles.instructionRow}>
                <View style={[styles.stepNumber, { backgroundColor: mealColor + "20" }]}>
                  <Text style={[styles.stepNumberText, { color: mealColor }]}>{i + 1}</Text>
                </View>
                <Text style={styles.instructionText}>{step}</Text>
              </View>
            ))}
          </View>
        </View>

        {recipe.rating != null && (
          <View style={styles.ratingSection}>
            <Text style={styles.ratingLabel}>Your rating</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Feather
                  key={star}
                  name="star"
                  size={22}
                  color={star <= (recipe.rating ?? 0) ? Colors.starActive : Colors.starInactive}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function MacroBlock({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <View style={styles.macroBlock}>
      <Text style={[styles.macroValue, { color }]}>{value}</Text>
      <Text style={styles.macroUnit}>{unit}</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 10,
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
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
  },
  mealBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  mealBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  recipeName: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: Colors.text,
    marginBottom: 16,
    lineHeight: 30,
  },
  timeRow: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  timeItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  timeDivider: {
    width: 1,
    backgroundColor: Colors.border,
  },
  timeLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.textMuted,
  },
  timeValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.text,
  },
  macroCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  macroGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  macroBlock: {
    alignItems: "center",
  },
  macroValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
  },
  macroUnit: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.textMuted,
  },
  macroLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.text,
    marginBottom: 12,
  },
  ingredientList: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 12,
  },
  ingredientDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  ingredientName: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.text,
    flex: 1,
  },
  ingredientAmount: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textMuted,
  },
  instructionList: {
    gap: 12,
  },
  instructionRow: {
    flexDirection: "row",
    gap: 14,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  stepNumberText: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  instructionText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.text,
    lineHeight: 21,
    flex: 1,
  },
  ratingSection: {
    alignItems: "center",
    paddingBottom: 10,
    gap: 8,
  },
  ratingLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textMuted,
  },
  stars: {
    flexDirection: "row",
    gap: 6,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    color: Colors.textSecondary,
  },
});
