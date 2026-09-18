import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommitteeManagementService } from '../../services/api';
import { useCommittee } from './_layout';
import { useAppTheme } from '../../context/ThemeContext';

export default function CommitteeDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { committeeId, committeeDetails } = useCommittee();

  const [stats, setStats] = useState({
    todayDonations: 0,
    todayExpenses: 0,
    totalDonations: 0,
    totalExpenses: 0,
    netBalance: 0,
    membersCount: 0,
  });

  const fetchDashboardData = async () => {
    if (!committeeId) return;
    try {
      setLoading(true);
      const res: any = await CommitteeManagementService.getDashboard(committeeId);
      const d = res?.data || res;
      if (d && d.total) {
        setStats({
          todayDonations: d.today?.donations || 0,
          todayExpenses: d.today?.expenses || 0,
          totalDonations: d.total?.donations || 0,
          totalExpenses: d.total?.expenses || 0,
          netBalance: d.total?.balance || 0,
          membersCount: d.memberCount || 0,
        });
      }
    } catch (err) {
      console.error('Failed to fetch committee dashboard stats:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [committeeId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  // Light theme matching the image, falling back gracefully for dark mode
  const bgMain = isDark ? colors.background : '#F8F9FA';
  const textTitle = isDark ? colors.textPrimary : '#111827';
  const textSub = isDark ? colors.textSecondary : '#6B7280';
  const cardBg = isDark ? colors.glassCard : '#FFFFFF';
  const cardBorder = isDark ? colors.glassBorder : '#E5E7EB';

  return (
    <View style={[styles.container, { backgroundColor: bgMain }]}>
      {/* Top Header */}
      <View style={[styles.headerContainer, { paddingTop: insets.top + 10, backgroundColor: bgMain }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextContainer}>
            <Text style={[styles.committeeTitle, { color: textTitle }]} numberOfLines={1}>
              {committeeDetails?.name || 'Ganesh Youth'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Ionicons name="location-sharp" size={14} color="#3B82F6" style={{ marginRight: 2 }} />
              <Text style={[styles.locationText, { color: textSub }]}>
                {committeeDetails?.village || 'Peddipalem'}, {committeeDetails?.district}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconCircleBtn} onPress={() => router.push('/notifications')}>
              <Ionicons name="notifications-outline" size={20} color="#111827" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.utsavBadge} onPress={() => router.push('/profile')}>
              <Image source={require('../../assets/icon.png')} style={{ width: 34, height: 34, borderRadius: 17, resizeMode: 'cover' }} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4F46E5" />}
      >
        {/* Net Balance Card */}
        <LinearGradient colors={['#5B54E5', '#493DD6']} style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>NET FESTIVAL BALANCE</Text>
          {loading ? (
            <ActivityIndicator color="#FFF" style={{ marginVertical: 12 }} />
          ) : (
            <Text style={styles.balanceAmount}>₹{stats.netBalance.toLocaleString('en-IN')}</Text>
          )}
          <View style={styles.balanceFooter}>
            <View style={styles.balanceCol}>
              <Text style={styles.balanceSubLabel}>Total Donations</Text>
              <Text style={styles.balanceSubVal}>₹{stats.totalDonations.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.balanceCol}>
              <Text style={styles.balanceSubLabel}>Total Expenses</Text>
              <Text style={styles.balanceSubVal}>₹{stats.totalExpenses.toLocaleString('en-IN')}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions Header */}
        <Text style={[styles.sectionHeader, { color: textTitle }]}>Management Controls</Text>

        <View style={styles.actionGrid}>
          {/* Record Donation */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/donations')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#E0F2F1' }]}>
              <Ionicons name="cash" size={22} color="#00897B" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Donations</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>Log cash/UPI</Text>
          </TouchableOpacity>

          {/* Record Expense */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/expenses')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#FFEBEE' }]}>
              <Ionicons name="receipt" size={22} color="#E53935" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Expenses</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>Upload bills</Text>
          </TouchableOpacity>

          {/* Manage Events */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/events')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#EDE7F6' }]}>
              <Ionicons name="calendar" size={22} color="#5E35B1" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Events</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>Schedules</Text>
          </TouchableOpacity>

          {/* Members */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/members')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="people" size={22} color="#1E88E5" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Members</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>{stats.membersCount} staff</Text>
          </TouchableOpacity>

          {/* Upload Reel */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/reels')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#E1F5FE' }]}>
              <Ionicons name="videocam" size={22} color="#039BE5" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Post Reel</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>Share video</Text>
          </TouchableOpacity>

          {/* Financial Reports */}
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => router.push('/reports')} activeOpacity={0.8}>
            <View style={[styles.actionIconBg, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="document-text" size={22} color="#FB8C00" />
            </View>
            <Text style={[styles.actionTitle, { color: textTitle }]}>Reports</Text>
            <Text style={[styles.actionSub, { color: textSub }]}>Audited PDFs</Text>
          </TouchableOpacity>
        </View>

        {/* Today Summary */}
        <Text style={[styles.sectionHeader, { color: textTitle }]}>Today's Summary</Text>
        <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: textSub }]}>Collected Today</Text>
            <Text style={styles.summaryAmountPlus}>+₹{stats.todayDonations.toLocaleString('en-IN')}</Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: cardBorder }]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: textSub }]}>Spent Today</Text>
            <Text style={styles.summaryAmountMinus}>-₹{stats.todayExpenses.toLocaleString('en-IN')}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerContainer: { paddingHorizontal: 20, paddingBottom: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTextContainer: { flex: 1, paddingRight: 12 },
  committeeTitle: { fontSize: 18, fontWeight: '800' },
  locationText: { fontSize: 12, fontWeight: '500' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircleBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  utsavBadge: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#3B82F6', overflow: 'hidden' },
  utsavText: { fontSize: 9, fontWeight: '800', color: '#E11D48', letterSpacing: 0.5 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12 },
  balanceCard: { borderRadius: 20, padding: 20, marginBottom: 20 },
  balanceLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255, 255, 255, 0.8)', letterSpacing: 1.2 },
  balanceAmount: { fontSize: 28, fontWeight: '800', color: '#FFF', marginVertical: 4 },
  balanceFooter: { flexDirection: 'row', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.2)' },
  balanceCol: { flex: 1 },
  divider: { width: 1, backgroundColor: 'rgba(255, 255, 255, 0.2)', marginHorizontal: 16 },
  balanceSubLabel: { fontSize: 10, color: 'rgba(255, 255, 255, 0.7)' },
  balanceSubVal: { fontSize: 14, fontWeight: '700', color: '#FFF', marginTop: 4 },
  sectionHeader: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 20 },
  actionCard: { width: '31%', marginBottom: 12, borderRadius: 16, padding: 14, borderWidth: 1, alignItems: 'center' },
  actionIconBg: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  actionSub: { fontSize: 10, textAlign: 'center' },
  summaryCard: { padding: 20, borderRadius: 16, borderWidth: 1 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryText: { fontSize: 14, fontWeight: '500' },
  summaryAmountPlus: { fontSize: 16, fontWeight: '700', color: '#10B981' },
  summaryAmountMinus: { fontSize: 16, fontWeight: '700', color: '#EF4444' },
  summaryDivider: { height: 1, marginVertical: 16 },
});
