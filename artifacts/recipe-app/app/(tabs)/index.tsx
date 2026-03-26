import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";

import { Colors } from "@/constants/colors";
import { generateRecipes, getProfile } from "@workspace/api-client-react";

export default function GenerateScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");

  const { data: profileData } = useQuery({
    queryKey: ["profile"],
    queryFn: () => getProfile(),
  });

  const profile = profileData;
  const calorieGoal = profile?.dailyCalorieGoal ?? 2000;
  const mealsPerDay = profile?.mealsPerDay ?? 3;

  const generateMutation = useMutation({
    mutationFn: () =>
      generateRecipes({
        ingredients,
        dailyCalorieGoal: calorieGoal,
        mealsPerDay,
      }),
    onSuccess: (data) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({
        pathname: "/generate",
        params: { data: JSON.stringify(data) },
      });
    },
    onError: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Error", "Could not generate recipes. Please try again.");
    },
  });

  const addIngredient = useCallback(() => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    const newIngredients = parts.filter(
      (p) => !ingredients.some((i) => i.toLowerCase() === p.toLowerCase())
    );
    if (newIngredients.length > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setIngredients((prev) => [...prev, ...newIngredients]);
    }
    setInputText("");
  }, [inputText, ingredients]);

  const removeIngredient = useCallback((index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarHeight + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>What's in your kitchen?</Text>
          <Text style={styles.subtitle}>
            Add your ingredients and we'll create personalized recipes
          </Text>
        </View>

        <View style={styles.goalCard}>
          <View style={styles.goalRow}>
            <View style={styles.goalItem}>
              <Text style={styles.goalValue}>{calorieGoal}</Text>
              <Text style={styles.goalLabel}>Daily Calories</Text>
            </View>
            <View style={styles.goalDivider} />
            <View style={styles.goalItem}>
              <Text style={styles.goalValue}>{mealsPerDay}</Text>
              <Text style={styles.goalLabel}>Meals per Day</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.editGoalBtn}
            onPress={() => router.push("/(tabs)/profile")}
          >
            <Text style={styles.editGoalText}>Edit goals</Text>
            <Feather name="chevron-right" size={14} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Ingredients
            {ingredients.length > 0 && (
              <Text style={styles.count}> ({ingredients.length})</Text>
            )}
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="e.g. chicken, rice, spinach"
              placeholderTextColor={Colors.textMuted}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={addIngredient}
              returnKeyType="done"
              autoCorrect={false}
              autoCapitalize="words"
            />
            <TouchableOpacity
              style={styles.addBtn}
              onPress={addIngredient}
              activeOpacity={0.8}
            >
              <Feather name="plus" size={20} color={Colors.textInverse} />
            </TouchableOpacity>
          </View>

          {ingredients.length === 0 ? (
            <View style={styles.emptyIngredients}>
              <Feather name="shopping-bag" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No ingredients added yet</Text>
              <Text style={styles.emptySubtext}>
                Add what you have — recipes will only use ingredients from your list
              </Text>
            </View>
          ) : (
            <View style={styles.chips}>
              {ingredients.map((ing, index) => (
                <TouchableOpacity
                  key={`${ing}-${index}`}
                  style={styles.chip}
                  onPress={() => removeIngredient(index)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.chipText}>{ing}</Text>
                  <Feather name="x" size={14} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {ingredients.length >= 2 && (
          <View style={styles.hint}>
            <Feather name="info" size={14} color={Colors.textMuted} />
            <Text style={styles.hintText}>
              Recipes will only draw from your ingredient list — not every ingredient needs to be used
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.generateBtn,
            ingredients.length < 2 && styles.generateBtnDisabled,
          ]}
          onPress={() => {
            if (ingredients.length < 2) return;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            generateMutation.mutate();
          }}
          activeOpacity={0.85}
          disabled={ingredients.length < 2 || generateMutation.isPending}
        >
          {generateMutation.isPending ? (
            <View style={styles.generateBtnInner}>
              <ActivityIndicator color={Colors.textInverse} size="small" />
              <Text style={styles.generateBtnText}>Creating your meal plan...</Text>
            </View>
          ) : (
            <View style={styles.generateBtnInner}>
              <Feather name="zap" size={20} color={Colors.textInverse} />
              <Text style={styles.generateBtnText}>
                {ingredients.length < 2
                  ? "Add at least 2 ingredients"
                  : "Generate Meal Plan"}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
  },
  header: {
    paddingTop: 16,
    paddingBottom: 20,
  },
  greeting: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.text,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 21,
  },
  goalCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  goalRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  goalItem: {
    flex: 1,
    alignItems: "center",
  },
  goalDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.border,
  },
  goalValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: Colors.primary,
  },
  goalLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  editGoalBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  editGoalText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.primary,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.text,
    marginBottom: 12,
  },
  count: {
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    height: 48,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.text,
  },
  addBtn: {
    width: 48,
    height: 48,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIngredients: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 8,
  },
  emptyText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: Colors.textSecondary,
  },
  emptySubtext: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 20,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primaryMuted,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: Colors.primary,
  },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  hintText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.textMuted,
    flex: 1,
  },
  generateBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  generateBtnDisabled: {
    backgroundColor: Colors.textMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  generateBtnInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  generateBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.textInverse,
  },
});
