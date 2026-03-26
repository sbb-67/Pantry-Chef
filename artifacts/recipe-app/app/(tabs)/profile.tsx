import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Colors } from "@/constants/colors";
import { getProfile, updateProfile } from "@workspace/api-client-react";

const MEAL_OPTIONS = [1, 2, 3, 4, 5, 6];

const CALORIE_PRESETS = [
  { label: "Weight Loss", value: 1500, icon: "trending-down" },
  { label: "Maintenance", value: 2000, icon: "minus" },
  { label: "Muscle Gain", value: 2500, icon: "trending-up" },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const queryClient = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: () => getProfile(),
  });

  const [calorieInput, setCalorieInput] = useState("");
  const [selectedMeals, setSelectedMeals] = useState(3);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setCalorieInput(profile.dailyCalorieGoal.toString());
      setSelectedMeals(profile.mealsPerDay);
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateProfile({
        dailyCalorieGoal: parseInt(calorieInput, 10),
        mealsPerDay: selectedMeals,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setIsDirty(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Saved", "Your nutrition goals have been updated!");
    },
    onError: () => {
      Alert.alert("Error", "Could not save settings. Try again.");
    },
  });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const calories = parseInt(calorieInput, 10) || 0;
  const caloriesPerMeal = selectedMeals > 0 ? Math.round(calories / selectedMeals) : 0;

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + 20 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Nutrition Goals</Text>
          <Text style={styles.subtitle}>
            Set your daily calorie target and meal preferences
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Calorie Goal</Text>
          <View style={styles.caloriePresets}>
            {CALORIE_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.value}
                style={[
                  styles.presetBtn,
                  calories === preset.value && styles.presetBtnActive,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setCalorieInput(preset.value.toString());
                  setIsDirty(true);
                }}
              >
                <Feather
                  name={preset.icon as any}
                  size={16}
                  color={calories === preset.value ? Colors.textInverse : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.presetLabel,
                    calories === preset.value && styles.presetLabelActive,
                  ]}
                >
                  {preset.label}
                </Text>
                <Text
                  style={[
                    styles.presetValue,
                    calories === preset.value && styles.presetValueActive,
                  ]}
                >
                  {preset.value} kcal
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.inputRow}>
            <View style={styles.calorieInputWrap}>
              <TextInput
                style={styles.calorieInput}
                value={calorieInput}
                onChangeText={(v) => {
                  setCalorieInput(v);
                  setIsDirty(true);
                }}
                keyboardType="numeric"
                returnKeyType="done"
                placeholder="e.g. 2000"
                placeholderTextColor={Colors.textMuted}
              />
              <Text style={styles.calorieUnit}>kcal</Text>
            </View>
          </View>

          {calories > 0 && selectedMeals > 0 && (
            <View style={styles.perMealHint}>
              <Feather name="info" size={13} color={Colors.primary} />
              <Text style={styles.perMealText}>
                ~{caloriesPerMeal} kcal per meal with {selectedMeals} meals
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Meals per Day</Text>
          <View style={styles.mealGrid}>
            {MEAL_OPTIONS.map((count) => (
              <TouchableOpacity
                key={count}
                style={[
                  styles.mealOption,
                  selectedMeals === count && styles.mealOptionActive,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedMeals(count);
                  setIsDirty(true);
                }}
              >
                <Text
                  style={[
                    styles.mealOptionNumber,
                    selectedMeals === count && styles.mealOptionNumberActive,
                  ]}
                >
                  {count}
                </Text>
                <Text
                  style={[
                    styles.mealOptionLabel,
                    selectedMeals === count && styles.mealOptionLabelActive,
                  ]}
                >
                  {count === 1 ? "meal" : "meals"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Feather name="zap" size={20} color={Colors.accent} />
              <Text style={styles.summaryValue}>{calories || profile?.dailyCalorieGoal || 0}</Text>
              <Text style={styles.summaryLabel}>Daily Goal</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Feather name="grid" size={20} color={Colors.primary} />
              <Text style={styles.summaryValue}>{selectedMeals}</Text>
              <Text style={styles.summaryLabel}>Meals/Day</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Feather name="divide" size={20} color="#5B6BE8" />
              <Text style={styles.summaryValue}>{caloriesPerMeal || "—"}</Text>
              <Text style={styles.summaryLabel}>Per Meal</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.saveBtn,
            !isDirty && styles.saveBtnDisabled,
          ]}
          onPress={() => updateMutation.mutate()}
          disabled={!isDirty || updateMutation.isPending || !calories}
          activeOpacity={0.85}
        >
          <Text style={styles.saveBtnText}>
            {updateMutation.isPending ? "Saving..." : "Save Goals"}
          </Text>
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
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.text,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.textSecondary,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.text,
    marginBottom: 14,
  },
  caloriePresets: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  presetBtn: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  presetLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  presetLabelActive: {
    color: Colors.textInverse,
  },
  presetValue: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: Colors.primary,
  },
  presetValueActive: {
    color: Colors.textInverse,
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
  },
  calorieInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    height: 52,
  },
  calorieInput: {
    flex: 1,
    fontFamily: "Inter_600SemiBold",
    fontSize: 20,
    color: Colors.text,
  },
  calorieUnit: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textMuted,
    marginLeft: 8,
  },
  perMealHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    backgroundColor: Colors.primaryMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  perMealText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: Colors.primary,
  },
  mealGrid: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  mealOption: {
    width: 80,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mealOptionActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  mealOptionNumber: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: Colors.text,
  },
  mealOptionNumberActive: {
    color: Colors.textInverse,
  },
  mealOptionLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.textMuted,
  },
  mealOptionLabelActive: {
    color: Colors.textInverse,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  summaryDivider: {
    width: 1,
    height: 50,
    backgroundColor: Colors.border,
  },
  summaryValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: Colors.text,
  },
  summaryLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.textMuted,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 17,
    alignItems: "center",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnDisabled: {
    backgroundColor: Colors.textMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  saveBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: Colors.textInverse,
  },
});
