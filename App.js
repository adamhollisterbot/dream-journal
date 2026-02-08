import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const Stack = createNativeStackNavigator();
const STORAGE_KEY = 'dream_journal';

const MOODS = [
  { emoji: '😴', label: 'Peaceful', color: '#4a9c6d' },
  { emoji: '😊', label: 'Happy', color: '#f1c40f' },
  { emoji: '😰', label: 'Anxious', color: '#e67e22' },
  { emoji: '😱', label: 'Scary', color: '#e74c3c' },
  { emoji: '🤔', label: 'Strange', color: '#9b59b6' },
];

const SUGGESTED_TAGS = ['flying', 'falling', 'water', 'people', 'animals', 'chase', 'lost', 'home', 'work', 'lucid'];

// ============ HOME SCREEN ============
function HomeScreen({ navigation }) {
  const [dreams, setDreams] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMood, setFilterMood] = useState(null);

  const loadDreams = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setDreams(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to load dreams:', e);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadDreams);
    return unsubscribe;
  }, [navigation, loadDreams]);

  const filteredDreams = dreams.filter((dream) => {
    const matchesSearch = searchQuery === '' || 
      dream.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dream.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesMood = filterMood === null || dream.mood === filterMood;
    return matchesSearch && matchesMood;
  }).sort((a, b) => new Date(b.date) - new Date(a.date));

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getMoodEmoji = (moodIndex) => MOODS[moodIndex]?.emoji || '😴';

  const renderDream = ({ item }) => (
    <TouchableOpacity
      style={styles.dreamCard}
      onPress={() => navigation.navigate('Detail', { dream: item })}
    >
      <View style={styles.dreamHeader}>
        <Text style={styles.dreamMood}>{getMoodEmoji(item.mood)}</Text>
        <Text style={styles.dreamDate}>{formatDate(item.date)}</Text>
      </View>
      <Text style={styles.dreamPreview} numberOfLines={2}>
        {item.content}
      </Text>
      {item.tags.length > 0 && (
        <View style={styles.tagRow}>
          {item.tags.slice(0, 3).map((tag, i) => (
            <View key={i} style={styles.tagChipSmall}>
              <Text style={styles.tagChipTextSmall}>#{tag}</Text>
            </View>
          ))}
          {item.tags.length > 3 && (
            <Text style={styles.moreTagsText}>+{item.tags.length - 3}</Text>
          )}
        </View>
      )}
      {item.recurring && (
        <Text style={styles.recurringBadge}>🔄 Recurring</Text>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>🌙 Dream Journal</Text>
          <TouchableOpacity
            style={styles.statsButton}
            onPress={() => navigation.navigate('Stats', { dreams })}
          >
            <Text style={styles.statsButtonText}>📊</Text>
          </TouchableOpacity>
        </View>
        
        <TextInput
          style={styles.searchInput}
          placeholder="Search dreams..."
          placeholderTextColor="#666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.moodFilter}>
          <TouchableOpacity
            style={[styles.moodChip, filterMood === null && styles.moodChipSelected]}
            onPress={() => setFilterMood(null)}
          >
            <Text style={styles.moodChipText}>All</Text>
          </TouchableOpacity>
          {MOODS.map((mood, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.moodChip, filterMood === i && styles.moodChipSelected]}
              onPress={() => setFilterMood(filterMood === i ? null : i)}
            >
              <Text style={styles.moodChipText}>{mood.emoji}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {filteredDreams.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>💭</Text>
          <Text style={styles.emptyText}>
            {dreams.length === 0 ? 'No dreams recorded yet' : 'No dreams match your search'}
          </Text>
          <Text style={styles.emptySubtext}>
            {dreams.length === 0 ? 'Tap + to log your first dream' : 'Try different keywords or filters'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredDreams}
          renderItem={renderDream}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
        />
      )}

      <TouchableOpacity
        style={styles.addButton}
        onPress={() => navigation.navigate('NewEntry')}
      >
        <Text style={styles.addButtonText}>+ Log Dream</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ============ NEW ENTRY SCREEN ============
function NewEntryScreen({ navigation, route }) {
  const existingDream = route.params?.dream;
  const [content, setContent] = useState(existingDream?.content || '');
  const [mood, setMood] = useState(existingDream?.mood ?? 0);
  const [tags, setTags] = useState(existingDream?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [recurring, setRecurring] = useState(existingDream?.recurring || false);

  const addTag = (tag) => {
    const cleaned = tag.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    if (cleaned && !tags.includes(cleaned) && tags.length < 10) {
      setTags([...tags, cleaned]);
    }
    setTagInput('');
  };

  const removeTag = (tag) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const saveDream = async () => {
    if (!content.trim()) {
      Alert.alert('Oops', 'Please describe your dream!');
      return;
    }

    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      let dreams = stored ? JSON.parse(stored) : [];

      const dreamEntry = {
        id: existingDream?.id || Date.now().toString(),
        content: content.trim(),
        mood,
        tags,
        recurring,
        date: existingDream?.date || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (existingDream) {
        dreams = dreams.map((d) => (d.id === existingDream.id ? dreamEntry : d));
      } else {
        dreams.push(dreamEntry);
      }

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(dreams));
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', 'Failed to save dream');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.entryContainer} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>How did it feel?</Text>
        <View style={styles.moodSelector}>
          {MOODS.map((m, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.moodOption,
                mood === i && { backgroundColor: m.color + '40', borderColor: m.color },
              ]}
              onPress={() => setMood(i)}
            >
              <Text style={styles.moodOptionEmoji}>{m.emoji}</Text>
              <Text style={[styles.moodOptionLabel, mood === i && { color: m.color }]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Describe your dream</Text>
        <TextInput
          style={styles.contentInput}
          placeholder="What happened in your dream?"
          placeholderTextColor="#666"
          value={content}
          onChangeText={setContent}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>Tags</Text>
        <View style={styles.tagInputRow}>
          <TextInput
            style={styles.tagInput}
            placeholder="Add a tag..."
            placeholderTextColor="#666"
            value={tagInput}
            onChangeText={setTagInput}
            onSubmitEditing={() => addTag(tagInput)}
            returnKeyType="done"
          />
          <TouchableOpacity style={styles.tagAddButton} onPress={() => addTag(tagInput)}>
            <Text style={styles.tagAddButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.suggestedTags}>
          {SUGGESTED_TAGS.filter((t) => !tags.includes(t)).slice(0, 6).map((tag) => (
            <TouchableOpacity key={tag} style={styles.suggestedTag} onPress={() => addTag(tag)}>
              <Text style={styles.suggestedTagText}>+ {tag}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tags.length > 0 && (
          <View style={styles.selectedTags}>
            {tags.map((tag) => (
              <TouchableOpacity key={tag} style={styles.selectedTag} onPress={() => removeTag(tag)}>
                <Text style={styles.selectedTagText}>#{tag} ×</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[styles.recurringToggle, recurring && styles.recurringToggleActive]}
          onPress={() => setRecurring(!recurring)}
        >
          <Text style={styles.recurringToggleText}>
            🔄 {recurring ? 'Recurring dream' : 'Mark as recurring?'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.saveButton} onPress={saveDream}>
          <Text style={styles.saveButtonText}>💾 Save Dream</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============ DETAIL SCREEN ============
function DetailScreen({ route, navigation }) {
  const { dream } = route.params;

  const formatFullDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const deleteDream = async () => {
    Alert.alert('Delete Dream', 'Are you sure you want to delete this entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const stored = await AsyncStorage.getItem(STORAGE_KEY);
          const dreams = stored ? JSON.parse(stored) : [];
          const updated = dreams.filter((d) => d.id !== dream.id);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.detailContainer}>
        <View style={styles.detailHeader}>
          <Text style={styles.detailMood}>{MOODS[dream.mood]?.emoji}</Text>
          <Text style={styles.detailMoodLabel}>{MOODS[dream.mood]?.label}</Text>
        </View>

        <Text style={styles.detailDate}>{formatFullDate(dream.date)}</Text>

        {dream.recurring && (
          <View style={styles.recurringBadgeLarge}>
            <Text style={styles.recurringBadgeText}>🔄 Recurring Dream</Text>
          </View>
        )}

        <View style={styles.detailContent}>
          <Text style={styles.detailText}>{dream.content}</Text>
        </View>

        {dream.tags.length > 0 && (
          <View style={styles.detailTags}>
            {dream.tags.map((tag) => (
              <View key={tag} style={styles.detailTag}>
                <Text style={styles.detailTagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.detailActions}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('NewEntry', { dream })}
          >
            <Text style={styles.editButtonText}>✏️ Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteButton} onPress={deleteDream}>
            <Text style={styles.deleteButtonText}>🗑️ Delete</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============ STATS SCREEN ============
function StatsScreen({ route }) {
  const { dreams } = route.params;

  const totalDreams = dreams.length;
  
  const moodCounts = MOODS.map((_, i) => dreams.filter((d) => d.mood === i).length);
  const maxMoodCount = Math.max(...moodCounts, 1);

  const tagCounts = {};
  dreams.forEach((d) => {
    d.tags.forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const recurringCount = dreams.filter((d) => d.recurring).length;

  const thisWeek = dreams.filter((d) => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return new Date(d.date) >= weekAgo;
  }).length;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{totalDreams}</Text>
          <Text style={styles.statLabel}>Dreams Recorded</Text>
        </View>

        <View style={styles.statRow}>
          <View style={styles.statCardSmall}>
            <Text style={styles.statNumberSmall}>{thisWeek}</Text>
            <Text style={styles.statLabelSmall}>This Week</Text>
          </View>
          <View style={styles.statCardSmall}>
            <Text style={styles.statNumberSmall}>{recurringCount}</Text>
            <Text style={styles.statLabelSmall}>Recurring</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Mood Distribution</Text>
        <View style={styles.moodBars}>
          {MOODS.map((m, i) => (
            <View key={i} style={styles.moodBarRow}>
              <Text style={styles.moodBarEmoji}>{m.emoji}</Text>
              <View style={styles.moodBarTrack}>
                <View
                  style={[
                    styles.moodBarFill,
                    { width: `${(moodCounts[i] / maxMoodCount) * 100}%`, backgroundColor: m.color },
                  ]}
                />
              </View>
              <Text style={styles.moodBarCount}>{moodCounts[i]}</Text>
            </View>
          ))}
        </View>

        {topTags.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Top Tags</Text>
            <View style={styles.topTags}>
              {topTags.map(([tag, count]) => (
                <View key={tag} style={styles.topTag}>
                  <Text style={styles.topTagText}>#{tag}</Text>
                  <Text style={styles.topTagCount}>{count}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {totalDreams === 0 && (
          <Text style={styles.noDataText}>Start logging dreams to see your patterns! 💭</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ============ APP ============
export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#1a1a2e' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: '#0f0f1a' },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="NewEntry" component={NewEntryScreen} options={{ title: 'Log Dream' }} />
        <Stack.Screen name="Detail" component={DetailScreen} options={{ title: 'Dream' }} />
        <Stack.Screen name="Stats" component={StatsScreen} options={{ title: 'Dream Stats' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ============ STYLES ============
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1a',
  },
  header: {
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 40 : 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a2e',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  statsButton: {
    padding: 8,
  },
  statsButtonText: {
    fontSize: 24,
  },
  searchInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 12,
    color: '#fff',
    fontSize: 15,
    marginBottom: 12,
  },
  moodFilter: {
    flexDirection: 'row',
  },
  moodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    marginRight: 8,
  },
  moodChipSelected: {
    backgroundColor: '#6c5ce7',
  },
  moodChipText: {
    color: '#fff',
    fontSize: 14,
  },
  listContainer: {
    padding: 15,
    paddingBottom: 100,
  },
  dreamCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  dreamHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dreamMood: {
    fontSize: 24,
  },
  dreamDate: {
    color: '#888',
    fontSize: 13,
  },
  dreamPreview: {
    color: '#ddd',
    fontSize: 15,
    lineHeight: 22,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    gap: 6,
  },
  tagChipSmall: {
    backgroundColor: '#2a2a4e',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  tagChipTextSmall: {
    color: '#aaa',
    fontSize: 11,
  },
  moreTagsText: {
    color: '#666',
    fontSize: 11,
    alignSelf: 'center',
  },
  recurringBadge: {
    color: '#9b59b6',
    fontSize: 11,
    marginTop: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  addButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#6c5ce7',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  entryContainer: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#aaa',
    marginBottom: 10,
    marginTop: 16,
  },
  moodSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moodOption: {
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#2a2a4e',
    minWidth: 60,
  },
  moodOptionEmoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  moodOptionLabel: {
    fontSize: 11,
    color: '#888',
  },
  contentInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    minHeight: 150,
    lineHeight: 24,
  },
  tagInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tagInput: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 12,
    color: '#fff',
    fontSize: 15,
  },
  tagAddButton: {
    backgroundColor: '#6c5ce7',
    width: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagAddButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  suggestedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  suggestedTag: {
    backgroundColor: '#2a2a4e',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  suggestedTagText: {
    color: '#888',
    fontSize: 13,
  },
  selectedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  selectedTag: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  selectedTagText: {
    color: '#fff',
    fontSize: 13,
  },
  recurringToggle: {
    backgroundColor: '#1a1a2e',
    padding: 14,
    borderRadius: 12,
    marginTop: 20,
    alignItems: 'center',
  },
  recurringToggleActive: {
    backgroundColor: '#9b59b640',
    borderWidth: 1,
    borderColor: '#9b59b6',
  },
  recurringToggleText: {
    color: '#aaa',
    fontSize: 15,
  },
  saveButton: {
    backgroundColor: '#4a9c6d',
    paddingVertical: 18,
    borderRadius: 30,
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 50,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  detailContainer: {
    padding: 20,
  },
  detailHeader: {
    alignItems: 'center',
    marginBottom: 10,
  },
  detailMood: {
    fontSize: 48,
    marginBottom: 8,
  },
  detailMoodLabel: {
    fontSize: 18,
    color: '#aaa',
  },
  detailDate: {
    textAlign: 'center',
    color: '#666',
    fontSize: 13,
    marginBottom: 20,
  },
  recurringBadgeLarge: {
    alignSelf: 'center',
    backgroundColor: '#9b59b640',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  recurringBadgeText: {
    color: '#9b59b6',
    fontSize: 14,
  },
  detailContent: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  detailText: {
    color: '#fff',
    fontSize: 17,
    lineHeight: 28,
  },
  detailTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 30,
  },
  detailTag: {
    backgroundColor: '#2a2a4e',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  detailTagText: {
    color: '#aaa',
    fontSize: 14,
  },
  detailActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 40,
  },
  editButton: {
    flex: 1,
    backgroundColor: '#6c5ce7',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#2a2a4e',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#e74c3c',
    fontSize: 16,
    fontWeight: '600',
  },
  statsContainer: {
    padding: 20,
  },
  statCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    marginBottom: 15,
  },
  statNumber: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 16,
    color: '#888',
    marginTop: 8,
  },
  statRow: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 25,
  },
  statCardSmall: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  statNumberSmall: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabelSmall: {
    fontSize: 13,
    color: '#888',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 15,
    marginTop: 10,
  },
  moodBars: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 15,
    marginBottom: 20,
  },
  moodBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  moodBarEmoji: {
    fontSize: 20,
    width: 30,
  },
  moodBarTrack: {
    flex: 1,
    height: 12,
    backgroundColor: '#2a2a4e',
    borderRadius: 6,
    marginHorizontal: 10,
    overflow: 'hidden',
  },
  moodBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  moodBarCount: {
    color: '#888',
    fontSize: 13,
    width: 25,
    textAlign: 'right',
  },
  topTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 30,
  },
  topTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  topTagText: {
    color: '#aaa',
    fontSize: 14,
  },
  topTagCount: {
    color: '#6c5ce7',
    fontSize: 14,
    fontWeight: 'bold',
  },
  noDataText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 15,
    marginTop: 30,
  },
});
