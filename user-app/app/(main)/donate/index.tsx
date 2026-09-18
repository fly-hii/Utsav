import { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, Image, Linking, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DonationService, CommitteeService } from '../../../services/api';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { GRADIENTS } from '../../../constants/theme';
import { useAppTheme } from '../../../context/ThemeContext';
import { generateDonationReceiptPDF } from '../../../utils/pdfGenerator';

export default function UserDonateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const initialCommId = typeof params?.committeeId === 'string' ? params.committeeId : null;
  const scrollViewRef = useRef<ScrollView>(null);

  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  
  const [step, setStep] = useState(initialCommId ? 2 : 1);
  const [donorName, setDonorName] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('1116');
  const [submitting, setSubmitting] = useState(false);
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);

  const [committees, setCommittees] = useState<any[]>([]);
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string | null>(initialCommId);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [isLocating, setIsLocating] = useState(false);
  const [isFetchingComm, setIsFetchingComm] = useState(false);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);

  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;  
    const dLon = (lon2 - lon1) * Math.PI / 180; 
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return R * c;
  };

  const [myReceipts, setMyReceipts] = useState<any[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(true);
  const [downloadingReceipt, setDownloadingReceipt] = useState<string | null>(null);

  const handleExportReceipt = async (donation: any) => {
    try {
      setDownloadingReceipt(donation.id);
      await generateDonationReceiptPDF({ name: donation.committeeName }, donation);
    } catch (err) {
      Alert.alert('Error', 'Failed to generate receipt PDF');
    } finally {
      setDownloadingReceipt(null);
    }
  };

  const presetAmounts = ['501', '1116', '2500', '5000', '10000'];

  const fetchReceipts = async () => {
    try {
      setLoadingReceipts(true);
      const donRes: any = await DonationService.getMyDonations().catch(() => []);
      const donList = Array.isArray(donRes) ? donRes : (Array.isArray(donRes?.data) ? donRes.data : []);
      setMyReceipts(donList);
    } catch (err) {
      console.error('Failed to fetch receipts:', err);
    } finally {
      setLoadingReceipts(false);
    }
  };

  const fetchCommittees = async (query = '') => {
    try {
      setIsFetchingComm(true);
      const commRes: any = await CommitteeService.getAll({ search: query }).catch(() => []);
      const commList = Array.isArray(commRes) ? commRes : (Array.isArray(commRes?.data) ? commRes.data : []);
      setCommittees(commList);
    } catch (err) {
      console.error('Failed to fetch committees:', err);
    } finally {
      setIsFetchingComm(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
    if (step === 1) {
      fetchCommittees();
    } else if (initialCommId && committees.length === 0) {
      fetchCommittees();
    }
  }, [step]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLoc({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      }
    })();
  }, []);

  useEffect(() => {
    if (step === 1) {
      setPage(1);
      const delay = setTimeout(() => {
        fetchCommittees(searchQuery);
      }, 500);
      return () => clearTimeout(delay);
    }
  }, [searchQuery]);

  const sortedCommittees = useMemo(() => {
    if (!userLoc) return committees;
    return [...committees].sort((a, b) => {
      if (!a.latitude || !a.longitude) return 1;
      if (!b.latitude || !b.longitude) return -1;
      const distA = getDistanceKm(userLoc.lat, userLoc.lng, parseFloat(a.latitude), parseFloat(a.longitude));
      const distB = getDistanceKm(userLoc.lat, userLoc.lng, parseFloat(b.latitude), parseFloat(b.longitude));
      return distA - distB;
    });
  }, [committees, userLoc]);

  const handleGetNearby = async () => {
    try {
      setIsLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        fetchCommittees();
        setIsLocating(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const commRes: any = await CommitteeService.getNearby(location.coords.latitude, location.coords.longitude, 5).catch(() => []);
      const commList = Array.isArray(commRes) ? commRes : (Array.isArray(commRes?.data) ? commRes.data : []);
      setCommittees(commList);
    } catch (err) {
      fetchCommittees();
    } finally {
      setIsLocating(false);
    }
  };

  const handleDonateSubmit = async () => {
    if (!donorName || !amount) {
      Alert.alert('Validation Error', 'Please enter your name and donation amount.');
      return;
    }

    const selectedComm = committees.find(c => c.id === selectedCommitteeId);
    if (selectedComm?.qrCodeS3Url && !screenshotUri) {
      Alert.alert('Validation Error', 'Please upload a screenshot of your successful UPI payment.');
      return;
    }

    try {
      setSubmitting(true);
      const res: any = await DonationService.create({
        committeeId: selectedCommitteeId || 'comm-kovvur-101',
        donorName,
        donorPhone: donorPhone || undefined,
        amount: amount,
        purpose: description.trim() ? description : 'Public Festival Contribution',
        paymentMethod: 'UPI',
      }, screenshotUri || undefined);

      if (screenshotUri) {
        Alert.alert(
          'Payment Under Review ⏳',
          `Your payment is under review. It will be verified within 24 hours and your donation receipt will generate after payment confirmation.`,
          [{ text: 'OK', onPress: () => { setDonorName(''); setDonorPhone(''); setDescription(''); setAmount('1116'); setScreenshotUri(null); setStep(1); fetchReceipts(); } }]
        );
      } else {
        Alert.alert(
          'Donation Successful! 💐',
          `Thank you ${donorName}! Your contribution of ₹${amount} has been received. Digital Receipt #${res?.data?.receiptNo || 'UTS-2026-REC'} issued to your account.`,
          [{ text: 'OK', onPress: () => { setDonorName(''); setDonorPhone(''); setDescription(''); setAmount('1116'); setScreenshotUri(null); setStep(1); fetchReceipts(); } }]
        );
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not process donation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectUpiPay = async () => {
    const selectedComm = committees.find(c => c.id === selectedCommitteeId);
    if (!selectedComm?.upiId) return;
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      Alert.alert('Invalid Amount', 'Please select or enter a valid amount.');
      return;
    }

    const upiUrl = `upi://pay?pa=${selectedComm.upiId}&pn=${encodeURIComponent(selectedComm.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent('Donation for Festival')}`;

    try {
      const supported = await Linking.canOpenURL(upiUrl);
      if (supported) {
        await Linking.openURL(upiUrl);
        Alert.alert(
          'Complete Payment',
          'After successful payment in your UPI app, please return here and upload the screenshot to get your digital receipt!'
        );
      } else {
        Alert.alert('No UPI App', 'Could not detect a UPI app. Please scan the QR code to pay.');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to open UPI app.');
    }
  };

  const handlePickScreenshot = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setScreenshotUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const selectedComm = committees.find(c => c.id === selectedCommitteeId);

  return (
    <LinearGradient colors={isDark ? GRADIENTS.dark : GRADIENTS.light} style={styles.container}>
      {/* Navigation Header */}
      <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 10 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]} onPress={() => {
            if (step === 2) setStep(1);
            else router.back();
          }} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Festival Annadanam 🪔</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Your contribution helps conduct the festival grandly</Text>
          </View>
          <View style={{ justifyContent: 'center', marginLeft: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity 
              onPress={() => scrollViewRef.current?.scrollToEnd({ animated: true })} 
              style={{ backgroundColor: `${colors.primary}26`, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: `${colors.primary}4D` }}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>Receipts</Text>
            </TouchableOpacity>
            <Image source={require('../../../assets/icon.png')} style={{ width: 40, height: 40, borderRadius: 10, resizeMode: 'cover' }} />
          </View>
        </View>
      </View>

      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
      >
      <ScrollView
        ref={scrollViewRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 20, paddingTop: 10 },
        ]}
      >


        {step === 1 && (
          <View>
            <View style={[styles.glassCard, { marginBottom: 16, backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Select a Committee</Text>

              <View style={styles.searchRow}>
                <View style={[styles.searchContainer, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>
                  <Ionicons name="search" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search by name or village..."
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.searchInput, { color: colors.textPrimary }]}
                  />
                </View>
                <TouchableOpacity style={[styles.locationBtn, { backgroundColor: `${colors.primary}26`, borderColor: `${colors.primary}4D` }]} onPress={handleGetNearby} disabled={isLocating}>
                  {isLocating ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="location" size={22} color={colors.primary} />}
                </TouchableOpacity>
              </View>

              {isFetchingComm ? (
                <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
              ) : sortedCommittees.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No committees found.</Text>
              ) : (
                <View style={{ gap: 12 }}>
                  {sortedCommittees.slice(0, page * 10).map((c) => {
                    const distance = userLoc && c.latitude && c.longitude
                      ? getDistanceKm(userLoc.lat, userLoc.lng, parseFloat(c.latitude), parseFloat(c.longitude)).toFixed(1)
                      : null;
                    return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.committeeCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}
                      onPress={() => {
                        setSelectedCommitteeId(c.id);
                        setStep(2);
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.committeeName, { color: colors.textPrimary }]} numberOfLines={1}>🛕 {c.name}</Text>
                        <Text style={[styles.committeeLocation, { color: colors.textSecondary }]} numberOfLines={1}>{c.village} • {c.district}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                        {distance && (
                          <View style={{ backgroundColor: `${colors.accent}33`, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginBottom: 6 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.accent }}>{distance} km</Text>
                          </View>
                        )}
                        <View style={[styles.donateBtnSmall, { backgroundColor: colors.primary }]}>
                          <Text style={[styles.donateBtnSmallText, { color: colors.textPrimary }]}>Donate</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  )})}
                  
                  {sortedCommittees.length > page * 10 && (
                    <TouchableOpacity 
                      style={{ padding: 14, alignItems: 'center', backgroundColor: colors.glassCard, borderColor: colors.glassBorder, borderWidth: 1, borderRadius: 14, marginTop: 8 }}
                      onPress={() => setPage(p => p + 1)}
                      activeOpacity={0.8}
                    >
                      <Text style={{ color: colors.primary, fontWeight: '600' }}>Load More</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          </View>
        )}

        {step === 2 && selectedComm && (
          <View style={[styles.glassCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>

            {/* Payment Verification Note */}
            <View style={[styles.verificationNoteCard, { backgroundColor: `${colors.warning}26`, borderColor: `${colors.warning}66` }]}>
              <Ionicons name="time-outline" size={24} color={colors.warning} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.verificationNoteTitle, { color: colors.warning }]}>Payment Verification Process ⏳</Text>
                <Text style={[styles.verificationNoteText, { color: colors.textPrimary }]}>
                  Your uploaded payment screenshot will be manually verified by the committee. An official digital receipt will be issued within 24-48 hours of successful verification.
                </Text>
              </View>
            </View>

            <View style={[styles.selectedCommHeader, { borderBottomColor: colors.glassBorder }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Selected Committee</Text>
              <Text style={[styles.presetTextActive, { color: colors.primary }]} numberOfLines={1}>🛕 {selectedComm.name} ({selectedComm.village})</Text>
            </View>

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Select Contribution Amount (₹)</Text>
              <View style={styles.presetRow}>
                {presetAmounts.map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => setAmount(amt)}
                    style={[styles.presetChip, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }, amount === amt && { backgroundColor: `${colors.primary}40`, borderColor: colors.primary }]}
                  >
                    <Text style={[styles.presetText, { color: colors.textSecondary }, amount === amt && { color: colors.primary }]}>₹{amt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="Custom Amount"
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                style={[styles.inputHighlight, { backgroundColor: colors.glassCard, borderColor: `${colors.accent}66`, color: colors.accent }]}
              />
            </View>

            {selectedComm.upiId && (
              <View style={styles.group}>
                <TouchableOpacity style={styles.upiIntentBtn} onPress={handleDirectUpiPay} activeOpacity={0.85}>
                  <LinearGradient colors={GRADIENTS.primary} style={styles.submitGradient}>
                    <Ionicons name="scan-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={[styles.submitText, { color: '#FFF' }]}>Pay with UPI App</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: 12, fontSize: 12 }}>OR</Text>
              </View>
            )}

            {selectedComm.qrCodeS3Url && (
              <View style={styles.group}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Scan to Pay via UPI *</Text>

                <View style={[styles.qrContainer, { borderColor: `${colors.primary}4D`, backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0,0,0,0.03)' }]}>
                  <LinearGradient colors={[`${colors.primary}1A`, 'rgba(214,40,40,0.05)']} style={StyleSheet.absoluteFill} />
                  <View style={[styles.qrWrapper, { shadowColor: colors.primary }]}>
                    <Image source={{ uri: selectedComm.qrCodeS3Url }} style={styles.qrImage} resizeMode="contain" />
                  </View>
                  <Text style={[styles.qrHelperText, { color: colors.textSecondary }]}>Scan using PhonePe, GPay, or Paytm</Text>
                </View>

                <TouchableOpacity style={[styles.uploadBtn, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }, screenshotUri && { backgroundColor: `${colors.success}1A`, borderColor: `${colors.success}66`, borderStyle: 'solid' }]} onPress={handlePickScreenshot} activeOpacity={0.8}>
                  <Ionicons name={screenshotUri ? "checkmark-circle" : "cloud-upload-outline"} size={22} color={screenshotUri ? colors.success : colors.textPrimary} style={{ marginRight: 8 }} />
                  <Text style={[styles.uploadText, { color: colors.textPrimary }, screenshotUri && { color: colors.success }]}>
                    {screenshotUri ? 'Payment Screenshot Attached' : 'Upload Payment Screenshot'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Full Name</Text>
              <TextInput
                value={donorName}
                onChangeText={setDonorName}
                placeholder="e.g. Rahul Sharma"
                placeholderTextColor={colors.textSecondary}
                style={[styles.input, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder, color: colors.textPrimary }]}
              />
            </View>

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Phone Number</Text>
              <TextInput
                value={donorPhone}
                onChangeText={setDonorPhone}
                placeholder="10-digit number"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                style={[styles.input, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder, color: colors.textPrimary }]}
              />
            </View>

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Message / Description (Optional)</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Any specific purpose or message?"
                placeholderTextColor={colors.textSecondary}
                style={[styles.input, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder, color: colors.textPrimary, minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]}
                multiline
              />
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleDonateSubmit} disabled={submitting} activeOpacity={0.85}>
              <LinearGradient colors={GRADIENTS.accent} style={styles.submitGradient}>
                {submitting ? <ActivityIndicator color="#FFF" /> : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={[styles.submitText, { color: colors.textPrimary }]}>Submit Payment Proof</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* User's Personal Donation Receipts Section */}
        {step === 1 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>My Donation Receipts</Text>
            {loadingReceipts ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
            ) : myReceipts.length === 0 ? (
              <View style={[styles.emptyReceiptCard, { backgroundColor: colors.glassCard, borderColor: colors.glassBorder }]}>
                <Ionicons name="receipt-outline" size={32} color={colors.textSecondary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>You have no recorded donation receipts yet.</Text>
              </View>
            ) : (
              myReceipts.map((rec) => (
                <View key={rec.id} style={[styles.receiptCard, { backgroundColor: `${colors.success}14`, borderColor: `${colors.success}4D` }]}>
                  <View style={styles.receiptHeader}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[styles.receiptNo, { color: colors.success }]} numberOfLines={1}>Receipt #{rec.receiptNo || 'UTS-2026-REC'}</Text>
                    </View>
                    <Text style={[styles.receiptAmount, { color: colors.success }]} numberOfLines={1}>+₹{(rec.amount || 0).toLocaleString('en-IN')}</Text>
                  </View>
                  <Text style={[styles.donorTitle, { color: colors.textPrimary }]} numberOfLines={1}>Donor: {rec.donorName || 'You'}</Text>
                  <Text style={[styles.receiptMeta, { color: colors.textSecondary }]} numberOfLines={2}>
                    🛕 {rec.committeeName || 'Sri Rama Youth Committee'} • {rec.purpose || 'Festival Contribution'} • {rec.paymentMethod || 'UPI'}
                  </Text>
                  {rec.status === 'PENDING' && (
                    <Text style={{ fontSize: 11, color: '#FCBF49', marginTop: 4, fontWeight: '700' }}>Verification Pending ⏳</Text>
                  )}
                  {rec.status === 'REJECTED' && (
                    <Text style={{ fontSize: 11, color: '#EF476F', marginTop: 4, fontWeight: '700' }}>Payment Rejected ❌</Text>
                  )}
                  <Text style={[styles.receiptDate, { color: colors.accent }]}>📅 {rec.date ? new Date(rec.date).toLocaleDateString() : 'Recent'}</Text>

                  {rec.status === 'VERIFIED' && (
                    <TouchableOpacity
                      style={[styles.downloadBtn, { backgroundColor: `${colors.success}26`, borderColor: `${colors.success}66` }]}
                      onPress={() => handleExportReceipt(rec)}
                      activeOpacity={0.8}
                      disabled={downloadingReceipt === rec.id}
                    >
                      {downloadingReceipt === rec.id ? (
                        <ActivityIndicator size="small" color={colors.success} style={{ marginRight: 6 }} />
                      ) : (
                        <Ionicons name="download-outline" size={14} color={colors.success} style={{ marginRight: 4 }} />
                      )}
                      <Text style={[styles.downloadText, { color: colors.success }]}>Download Official Digital Receipt PDF</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 80 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12, borderWidth: 1 },
  title: { fontSize: 18, fontWeight: '600' },
  subtitle: { fontSize: 11, marginTop: 2 },
  glassCard: { borderRadius: 20, padding: 20, borderWidth: 1, marginBottom: 24 },

  // Search & Committee List Styles
  searchRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  searchContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, borderWidth: 1 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 14 },
  locationBtn: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  committeeCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, borderWidth: 1 },
  committeeName: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  committeeLocation: { fontSize: 12 },
  donateBtnSmall: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  donateBtnSmallText: { fontWeight: '700', fontSize: 13 },

  // Donation Form Styles
  verificationNoteCard: { flexDirection: 'row', padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 20, alignItems: 'center' },
  verificationNoteTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  verificationNoteText: { fontSize: 12, lineHeight: 18 },
  selectedCommHeader: { paddingBottom: 16, marginBottom: 16, borderBottomWidth: 1 },

  group: { marginBottom: 18 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  presetChip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 },
  presetChipActive: { },
  presetText: { fontSize: 12, fontWeight: '700' },
  presetTextActive: { },
  inputHighlight: { borderRadius: 12, padding: 14, fontSize: 18, fontWeight: '600', borderWidth: 1 },
  input: { borderRadius: 12, padding: 14, borderWidth: 1 },
  submitBtn: { marginTop: 10, borderRadius: 14, overflow: 'hidden' },
  submitGradient: { paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  submitText: { fontWeight: '600', fontSize: 15 },
  upiIntentBtn: { height: 52, borderRadius: 12, overflow: 'hidden', marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '600', marginBottom: 12 },
  emptyReceiptCard: { padding: 24, borderRadius: 16, alignItems: 'center', borderWidth: 1 },
  emptyText: { fontSize: 12, marginTop: 8, textAlign: 'center' },
  receiptCard: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
  receiptHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  receiptNo: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  receiptAmount: { fontSize: 18, fontWeight: '700' },
  donorTitle: { fontSize: 13, fontWeight: '700' },
  receiptMeta: { fontSize: 11, marginTop: 4 },
  receiptDate: { fontSize: 10, marginTop: 4, fontWeight: '600' },
  downloadBtn: { marginTop: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, alignSelf: 'flex-start', borderWidth: 1 },
  downloadText: { fontSize: 11, fontWeight: '600' },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed' },
  uploadBtnSuccess: { },
  uploadText: { fontSize: 14, fontWeight: '700' },
  qrContainer: { overflow: 'hidden', borderRadius: 16, borderWidth: 1, padding: 24, alignItems: 'center', marginBottom: 16 },
  qrWrapper: { padding: 12, backgroundColor: '#FFF', borderRadius: 16, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8, marginBottom: 16 },
  qrImage: { width: 180, height: 180 },
  qrHelperText: { fontSize: 12, fontWeight: '600' },
});
