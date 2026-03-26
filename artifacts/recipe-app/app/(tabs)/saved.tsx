import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Platform,
  Alert,
  Modal,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Colors } from "@/constants/colors";
import { getSavedRecipes, deleteRecipe, rateRecipe } from "@workspace/api-client-react";
import type { SavedRecipe } from "@workspace/api-client-react";

const MEAL_COLORS: Record<string, string> = {
  breakfast: Colors.mealColors.breakfast,
  lunch: Colors.mealColors.lunch,
  dinner: Colors.mealColors.dinner,
  snack: Colors.mealColors.snack,
};

export default function SavedScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const queryClient = useQueryClient();
  const [ratingRecipe, setRatingRecipe] = useState<SavedRecipe | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["saved-recipes"],
    queryFn: () => getSavedRecipes(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteRecipe(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-recipes"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const rateMutation = useMutation({
    mutationFn: ({ id, rating }: { id: number; rating: number }) =>
      rateRecipe(id, { rating }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-recipes"] });
      setRatingRecipe(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const confirmDelete = (recipe: SavedRecipe) => {
    Alert.alert("Delete Recipe", `Remove "${recipe.name}" from saved?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMutation.mutate(recipe.id),
      },
    ]);
  };

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const recipes = data?.recipes ?? [];

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Saved Recipes</Text>
        {recipes.length > 0 && (
          <Text style={styles.subtitle}>{recipes.length} recipe{recipes.length !== 1 ? "s" : ""}</Text>
        )}
      </View>

      {isLoading ? (
        <View style={styles.loadingState}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      ) : recipes.length === 0 ? (
        <View style={styles.emptyState}>
          <Feather name="heart" size={44} color={Colors.textMuted} />
          <Text style={styles.emptyTitle}>No saved recipes yet</Text>
          <Text style={styles.emptySubtitle}>
            Generate a meal plan and save the recipes you love
          </Text>
          <TouchableOpacity
            style={styles.generateBtn}
            onPress={() => router.push("/(tabs)")}
          >
            <Text style={styles.generateBtnText}>Generate Recipes</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingBottom: tabBarHeight + 20, paddingHorizontal: 20 }}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onRefresh={refetch}
          refreshing={false}
          renderItem={({ item }) => (
            <SavedRecipeCard
              recipe={item}
              onPress={() =>
                router.push({
                  pathname: "/recipe-detail",
                  params: { recipe: JSON.stringify(item) },
                })
              }
              onDelete={() => confirmDelete(item)}
              onRate={() => setRatingRecipe(item)}
            />
          )}
        />
      )}

      <RatingModal
        recipe={ratingRecipe}
        onClose={() => setRatingRecipe(null)}
        onRate={(rating) => {
          if (ratingRecipe) {
            rateMutation.mutate({ id: ratingRecipe.id, rating });
          }
        }}
      />
    </View>
  );
}

function SavedRecipeCard({
  recipe,
  onPress,
  onDelete,
  onRate,
}: {
  recipe: SavedRecipe;
  onPress: () => void;
  onDelete: () => void;
  onRate: () => void;
}) {
  const mealColor = MEAL_COLORS[recipe.mealType] ?? Colors.primary;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={[styles.mealDot, { backgroundColor: mealColor }]} />
        <Text style={[styles.mealType, { color: mealColor }]}>
          {recipe.mealType.charAt(0).toUpperCase() + recipe.mealType.slice(1)}
        </Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={(e) => { e.stopPropagation(); onRate(); }}
        >
          <Feather name="star" size={16} color={recipe.rating ? Colors.starActive : Colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={(e) => { e.stopPropagation(); onDelete(); }}
        >
          <Feather name="trash-2" size={16} color={Colors.error} />
        </TouchableOpacity>
      </View>

      <Text style={styles.cardName}>{recipe.name}</Text>

      <View style={styles.cardMeta}>
        <View style={styles.metaItem}>
          <Text style={[styles.metaValue, { color: Colors.accent }]}>{recipe.calories}</Text>
          <Text style={styles.metaLabel}>kcal</Text>
        </View>
        <View style={styles.metaItem}>
          <Text style={[styles.metaValue, { color: Colors.primary }]}>{Math.round(recipe.protein)}g</Text>
          <Text style={styles.metaLabel}>protein</Text>
        </View>
        <View style={styles.metaItem}>
          <Feather name="clock" size={13} color={Colors.textMuted} />
          <Text style={styles.metaLabel}>{recipe.prepTime + recipe.cookTime}m</Text>
        </View>
        {recipe.rating != null && (
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Feather
                key={s}
                name="star"
                size={12}
                color={s <= recipe.rating! ? Colors.starActive : Colors.starInactive}
              />
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

function RatingModal({
  recipe,
  onClose,
  onRate,
}: {
  recipe: SavedRecipe | null;
  onClose: () => void;
  onRate: (rating: number) => void;
}) {
  const [selected, setSelected] = useState(0);

  React.useEffect(() => {
    if (recipe) setSelected(recipe.rating ?? 0);
  }, [recipe]);

  return (
    <Modal visible={!!recipe} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard}>
          <Text style={styles.modalTitle}>Rate this recipe</Text>
          <Text style={styles.modalRecipeName}>{recipe?.name}</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setSelected(star)}
                style={styles.starBtn}
              >
                <Feather
                  name="star"
                  size={36}
                  color={star <= selected ? Colors.starActive : Colors.starInactive}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.rateConfirmBtn, !selected && styles.rateConfirmBtnDisabled]}
            onPress={() => { if (selected) onRate(selected); }}
            disabled={!selected}
          >
            <Text style={styles.rateConfirmText}>Save Rating</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textMuted,
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.textMuted,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    gap: 12,
  },
  emptyTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    color: Colors.text,
  },
  emptySubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  generateBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  generateBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.textInverse,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  mealDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mealType: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  actionBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: Colors.surfaceAlt,
    marginLeft: 4,
  },
  cardName: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: Colors.text,
    marginBottom: 12,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  metaValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  metaLabel: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.textMuted,
  },
  ratingRow: {
    flexDirection: "row",
    gap: 2,
    marginLeft: "auto",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 28,
    width: "100%",
    alignItems: "center",
    gap: 16,
  },
  modalTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    color: Colors.text,
  },
  modalRecipeName: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  starsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 8,
  },
  starBtn: {
    padding: 4,
  },
  rateConfirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  rateConfirmBtnDisabled: {
    backgroundColor: Colors.textMuted,
  },
  rateConfirmText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.textInverse,
  },
  cancelBtn: {
    paddingVertical: 8,
  },
  cancelText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.textMuted,
  },
});
