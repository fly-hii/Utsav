import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Linking, Platform, Image, TextInput, KeyboardAvoidingView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { CommitteeService } from '../../services/api';
import { GRADIENTS } from '../../constants/theme';
import { useAppTheme } from '../../context/ThemeContext';

export default function UserHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationName, setLocationName] = useState('Fetching GPS Location...');
  const [nearbyCommittees, setNearbyCommittees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [userName, setUserName] = useState('Devotee');

  const filteredCommittees = nearbyCommittees.filter(c =>
    (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.village || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.templeName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const fetchCommitteesFallback = async () => {
    try {
      const res: any = await CommitteeService.getAll();
      const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      setNearbyCommittees(list);
    } catch {
      setNearbyCommittees([]);
    }
  };

  const requestGpsLocation = async () => {
    try {
      setLoading(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Permission Required 📍', 'Please grant location permission to discover nearby village festivals & temple committees.');
        setLocationName('GPS Location Disabled');
        fetchCommitteesFallback();
        return;
      }

      const currentLoc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(currentLoc);

      const reverse = await Location.reverseGeocodeAsync({
        latitude: currentLoc.coords.latitude,
        longitude: currentLoc.coords.longitude,
      });

      if (reverse && reverse.length > 0) {
        const place = reverse[0];
        setLocationName(`📍 ${place.city || place.subregion || place.district || 'Near You'}, ${place.region || 'AP'}`);
      } else {
        setLocationName(`📍 Lat: ${currentLoc.coords.latitude.toFixed(2)}, Lng: ${currentLoc.coords.longitude.toFixed(2)}`);
      }

      const res: any = await CommitteeService.getNearby(currentLoc.coords.latitude, currentLoc.coords.longitude);
      const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      if (list.length > 0) {
        setNearbyCommittees(list);
      } else {
        fetchCommitteesFallback();
      }
    } catch (err) {
      console.error('GPS Location error:', err);
      setLocationName('📍 Near Kovvur, Andhra Pradesh');
      fetchCommitteesFallback();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    requestGpsLocation();
  }, []);

  return (
    <LinearGradient colors={isDark ? GRADIENTS.dark : GRADIENTS.light} style={styles.container}>
      {/* Committee-Style Header */}
      <View style={[styles.headerContainer, { paddingTop: insets.top + 10, backgroundColor: colors.background }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.committeeTitle, { color: colors.textPrimary, flexShrink: 1 }]} numberOfLines={1}>{userName}</Text>
              <View style={[styles.badgeApproved, { backgroundColor: `${colors.success}26`, borderColor: `${colors.success}4D` }]}>
                <Text style={[styles.badgeText, { color: colors.success }]}>Villager</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => requestGpsLocation()} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Ionicons name="location-sharp" size={14} color="#3B82F6" style={{ marginRight: 2 }} />
              <Text style={[styles.locationText, { color: colors.textSecondary }]} numberOfLines={1}>
                {locationName || 'Unknown Location'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity style={[styles.iconCircleBtn, { backgroundColor: colors.glassCard }]} onPress={() => router.push('/(main)/notifications')} activeOpacity={0.7}>
              <Ionicons name="notifications-outline" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.utsavBadge} onPress={() => router.push('/(main)/profile')} activeOpacity={0.8}>
              <Image source={require('../../assets/icon.png')} style={{ width: 34, height: 34, borderRadius: 17, resizeMode: 'cover' }} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 40, paddingTop: 12 },
          ]}
        >

          {/* Quick Actions Header */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 12 }]}>Explore</Text>

          <View style={styles.actionGrid}>
            <TouchableOpacity style={[styles.actionCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]} onPress={() => router.push('/(main)/events')} activeOpacity={0.8}>
              <View style={[styles.actionIconBg, { backgroundColor: '#EDE7F6' }]}>
                <Ionicons name="calendar" size={22} color="#5E35B1" />
              </View>
              <Text style={[styles.actionTitle, { color: colors.textPrimary }]} numberOfLines={1}>Events</Text>
              <Text style={[styles.actionSub, { color: colors.textSecondary }]} numberOfLines={1}>Schedules</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]} onPress={() => router.push('/(main)/donate')} activeOpacity={0.8}>
              <View style={[styles.actionIconBg, { backgroundColor: '#E0F2F1' }]}>
                <Ionicons name="cash" size={22} color="#00897B" />
              </View>
              <Text style={[styles.actionTitle, { color: colors.textPrimary }]} numberOfLines={1}>Donate</Text>
              <Text style={[styles.actionSub, { color: colors.textSecondary }]} numberOfLines={1}>Support</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]} onPress={() => router.push('/(main)/reels')} activeOpacity={0.8}>
              <View style={[styles.actionIconBg, { backgroundColor: '#E1F5FE' }]}>
                <Ionicons name="videocam" size={22} color="#039BE5" />
              </View>
              <Text style={[styles.actionTitle, { color: colors.textPrimary }]} numberOfLines={1}>Reels</Text>
              <Text style={[styles.actionSub, { color: colors.textSecondary }]} numberOfLines={1}>Watch</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]} onPress={() => router.push('/(main)/committees')} activeOpacity={0.8}>
              <View style={[styles.actionIconBg, { backgroundColor: '#E3F2FD' }]}>
                <Ionicons name="people" size={22} color="#1E88E5" />
              </View>
              <Text style={[styles.actionTitle, { color: colors.textPrimary }]} numberOfLines={1}>Committees</Text>
              <Text style={[styles.actionSub, { color: colors.textSecondary }]} numberOfLines={1}>Directory</Text>
            </TouchableOpacity>
          </View>

          {/* Premium Search Bar */}
          <View style={[styles.searchContainer, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>
            <Ionicons name="search" size={20} color={colors.textSecondary} style={{ marginRight: 10 }} />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search villages, temples or committees..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              selectionColor={colors.primary}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Nearby GPS Festival Committees */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>GPS Nearby Festival Committees</Text>
            <TouchableOpacity onPress={() => router.push('/(main)/committees')}>
              <Text style={[styles.seeAllText, { color: colors.accent }]}>See All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
          ) : filteredCommittees.length === 0 ? (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
                {searchQuery ? 'No committees found matching your search.' : 'No nearby festival committees found in database.'}
              </Text>
            </View>
          ) : (
            filteredCommittees.map((committee) => (
              <TouchableOpacity
                key={committee.id}
                style={[styles.committeeCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}
                onPress={() => router.push(`/(main)/committees/${committee.id}`)}
                activeOpacity={0.85}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.committeeName, { color: colors.textPrimary }]} numberOfLines={1}>{committee.name}</Text>
                    <Text style={[styles.templeName, { color: colors.textSecondary }]} numberOfLines={1}>{committee.templeName}</Text>
                    <Text style={[styles.villageLocation, { color: colors.textMuted }]} numberOfLines={1}>📍 {committee.village}, {committee.district}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {committee.distance && (
                      <View style={[styles.distanceBadge, { backgroundColor: `${colors.accent}33` }]}>
                        <Text style={[styles.distanceText, { color: colors.accent }]}>{parseFloat(committee.distance).toFixed(1)} km</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={{ marginLeft: 8 }}
                      onPress={() => {
                        const query = committee.latitude && committee.longitude
                          ? `${committee.latitude},${committee.longitude}`
                          : `${committee.templeName || committee.name}, ${committee.village}, ${committee.district}`;
                        Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
                      }}
                    >
                      <Ionicons name="navigate-circle" size={26} color={colors.accent} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={[styles.cardFooter, { borderTopColor: colors.glassBorder }]}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.festivalTag, { color: colors.accent }]} numberOfLines={1}>🚩 {committee.festivalName || 'Village Festival'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.cardBtn, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}
                      onPress={() => router.push(`/(main)/committees/${committee.id}`)}
                    >
                      <Text style={[styles.cardBtnText, { color: colors.textPrimary }]}>View</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.cardBtn, { backgroundColor: `${colors.success}26`, borderColor: `${colors.success}4D` }]}
                      onPress={() => router.push(`/(main)/donate?committeeId=${committee.id}`)}
                    >
                      <Text style={[styles.cardBtnText, { color: colors.success }]}>Donate</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  headerContainer: { paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(150, 150, 150, 0.15)', marginBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTextContainer: { flex: 1, paddingRight: 12 },
  committeeTitle: { fontSize: 18, fontWeight: '800' },
  locationText: { fontSize: 12, fontWeight: '500' },
  badgeApproved: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  badgeText: { fontSize: 9, fontWeight: '600', textTransform: 'uppercase' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircleBtn: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  utsavBadge: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#3B82F6', overflow: 'hidden' },

  // Search Bar
  searchContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 16, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '500' },


  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 20 },
  actionCard: { width: '48%', marginBottom: 12, borderRadius: 16, padding: 14, borderWidth: 1, alignItems: 'center' },
  actionIconBg: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionTitle: { fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  actionSub: { fontSize: 11, textAlign: 'center' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '600' },
  seeAllText: { fontSize: 12, fontWeight: '700' },
  committeeCard: { borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  committeeName: { fontSize: 15, fontWeight: '700' },
  templeName: { fontSize: 12, marginTop: 2 },
  villageLocation: { fontSize: 11, marginTop: 4 },
  distanceBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  distanceText: { fontSize: 10, fontWeight: '700' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 10 },
  festivalTag: { fontSize: 11, fontWeight: '600' },
  cardBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  cardBtnText: { fontSize: 11, fontWeight: '700' },
});
