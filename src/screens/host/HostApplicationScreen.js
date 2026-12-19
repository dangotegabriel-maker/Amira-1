import {useSessionGuard} from '../../hooks/useSessionGuard';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FadeIn, Gradient, IconTile, Pressy, Screen, Steps, useInsets } from '../../components/ui';
import { Text, TextInput } from '../../components/ThemedText';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CheckCircle2, ChevronLeft, Clock, ChevronRight, ImagePlus, Video, X } from 'lucide-react-native';
import { useUser } from '../../context/UserContext';
import { COLORS } from '../../theme/COLORS';
import { calculateAgeFromDob, isApprovedHost } from '../../models/userModel';
import { INITIAL_HOST_TIER } from '../../config/pricing';
import { BIO_TEMPLATES } from '../../data/bioTemplates';
import { mediaService } from '../../services/mediaService';
import { hostApplicationService } from '../../services/hostApplicationService';
import { dbService } from '../../services/firebaseService';
import { canContinueWithoutMedia, getMissingCreatorRequirements } from '../../utils/creatorApplication';
import { mediaUploadsEnabled as uploadsOn } from '../../config/mediaUploads';

const { INTERESTS, controlledInterests } = require('../../../functions/src/hostDiscoveryDomain');

const STEPS = ['About You', 'Your Profile', 'Photos', 'Intro Video', 'Verification', 'Payout Setup', 'Review & Submit'];
const VERIFICATION_ACTIONS = ['Face centered', 'Look straight', 'Turn slightly left', 'Turn slightly right', 'Blink'];
const isDevelopmentBuild = typeof __DEV__ !== 'undefined' && __DEV__ === true;
const mediaUploadsEnabled = uploadsOn();

const HostApplicationScreen = ({ navigation }) => {
  const { user, refreshUser } = useUser();
  const insets = useInsets();
  const current=useSessionGuard();
  const [step, setStep] = useState(0);
  const [applicationStatus, setApplicationStatus] = useState(user?.hostStatus?.verificationStatus || 'not_started');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const actionLock = useMemo(() => ({ current: false }), [current]);
  const [loadError, setLoadError] = useState(false), [retry, setRetry] = useState(0);
  const [bio, setBio] = useState(user?.bio || '');
  const [interests, setInterests] = useState([]);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [introVideo, setIntroVideo] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [payoutMethod, setPayoutMethod] = useState('');

  useEffect(() => {
    setStep(0); setApplicationStatus(user?.hostStatus?.verificationStatus || 'not_started');
    setBio(user?.bio || ''); setInterests([]); setProfilePhoto(null); setGallery([]);
    setIntroVideo(null); setEvidence([]); setPayoutMethod('');
  }, [current]);

  useEffect(() => {
    setLoading(true); setLoadError(false); setBusy(false);
    hostApplicationService.getApplication({ requireServer: true, isCurrent: current }).then((application) => {
      if (!current() || !application) return;
      setApplicationStatus(application.status || 'in_progress');
      setBio(application.details?.bio || '');
      setInterests(controlledInterests(application.details?.interests));
      setProfilePhoto(application.media?.profilePhoto || null);
      setGallery(application.media?.gallery || []);
      setIntroVideo(application.media?.introVideo || null);
      setEvidence(application.verification?.evidence || []);
      setPayoutMethod(application.payoutSetup?.method || '');
    }).catch(() => { if(current())setLoadError(true); }).finally(() => {if(current())setLoading(false);});
  }, [current, retry]);

  const parsedInterests = controlledInterests(interests);

  const pickAndUpload = async ({ kind = 'image', category, camera = false, includeDownloadUrl = true }) => {
    const permission = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!current()) return null;
    if (!permission.granted) throw new Error(`${camera ? 'Camera' : 'Media library'} permission is required.`);
    const options = { quality: 0.8, mediaTypes: kind === 'video' ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images };
    if (kind === 'video') options.videoMaxDuration = 30;
    const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!current() || result.canceled) return null;
    return mediaService.uploadUserMedia({ isCurrent: current, asset: result.assets[0], category, kind, includeDownloadUrl });
  };

  const performUpload = async (work) => {
    if(!current() || actionLock.current)return;
    actionLock.current = true;
    setBusy(true);
    try { await work(); } catch (error) { if(current())Alert.alert(error.code === 'application/unconfirmed' ? 'Application update not confirmed' : 'Upload failed', error.message || 'Please try again.'); }
    finally { actionLock.current = false; if(current())setBusy(false); }
  };

  const saveMediaDraft = async patch => {
    try { await hostApplicationService.saveDraft(patch, { isCurrent: current }); }
    catch (_) {
      if (current()) setLoadError(true);
      const error = new Error('The application update was not confirmed. Reload the saved draft before making another change.');
      error.code = 'application/unconfirmed';
      throw error;
    }
  };

  // A rejected draft response can follow a committed write. Retain uploaded media
  // on uncertainty; only delete old media after a confirmed replacement/removal.
  const uploadMainPhoto = () => performUpload(async () => {
    const media = await pickAndUpload({ category: 'profile', kind: 'image' });
    if (!current() || !media) return;
    const previous = profilePhoto;
    await saveMediaDraft({ media: { profilePhoto: media, gallery, ...(introVideo ? { introVideo } : {}) } });
    if (!current()) return;
    setProfilePhoto(media);
    try { await dbService.updateUserProfile(user.uid, { profilePic: media.url, updatedAt: new Date() }); }
    catch (_) {
      if (current()) Alert.alert('Application photo saved', 'Your application has the new photo. Your profile photo could not be confirmed; reopen Edit Profile to check it.');
      // The profile may still reference the previous file. Retain both files.
      return;
    }
    if (!current()) return;
    if (previous?.path && previous.path !== media.path) mediaService.deleteOwnedMedia(previous.path, { isCurrent: current }).catch(() => {});
  });

  const uploadGalleryPhoto = () => performUpload(async () => {
    if (gallery.length >= 4) throw new Error('You can add up to four additional photos.');
    const media = await pickAndUpload({ category: 'gallery', kind: 'image' });
    if (!current() || !media) return;
    const nextGallery = [...gallery, media];
    await saveMediaDraft({ media: { ...(profilePhoto ? { profilePhoto } : {}), gallery: nextGallery, ...(introVideo ? { introVideo } : {}) } });
    if (!current()) return;
    setGallery(nextGallery);
  });

  const removeGalleryPhoto = (media) => performUpload(async () => {
    const nextGallery = gallery.filter((item) => item.path !== media.path);
    await saveMediaDraft({ media: { ...(profilePhoto ? { profilePhoto } : {}), gallery: nextGallery, ...(introVideo ? { introVideo } : {}) } });
    if (!current()) return;
    setGallery(nextGallery);
    await mediaService.deleteOwnedMedia(media.path, { isCurrent: current }).catch(() => {});
  });

  const uploadIntroVideo = () => performUpload(async () => {
    const media = await pickAndUpload({ category: 'intro-video', kind: 'video' });
    if (!current() || !media) return;
    const previous = introVideo;
    await saveMediaDraft({ media: { ...(profilePhoto ? { profilePhoto } : {}), gallery, introVideo: media } });
    if (!current()) return;
    setIntroVideo(media);
    if (previous?.path && previous.path !== media.path) mediaService.deleteOwnedMedia(previous.path, { isCurrent: current }).catch(() => {});
  });

  const uploadVerificationCapture = (action, index) => performUpload(async () => {
    const media = await pickAndUpload({ category: `verification/${index + 1}`, camera: true, includeDownloadUrl: false });
    if (!current() || !media) return;
    const previous = evidence.find((item) => item.order === index);
    const nextEvidence = [...evidence.filter((item) => item.order !== index), { ...media, action, order: index }].sort((a, b) => a.order - b.order);
    await saveMediaDraft({ verification: { method: 'manual_review', evidence: nextEvidence, status: 'captured' } });
    if (!current()) return;
    setEvidence(nextEvidence);
    if (previous?.path) mediaService.deleteOwnedMedia(previous.path, { isCurrent: current }).catch(() => {});
  });

  const saveCurrentStep = async () => {
    if ((calculateAgeFromDob(user?.dob) || 0) < 18) throw new Error('You must be at least 18 years old to apply.');
    if (step === 1) {
      if (bio.trim().length < 20) throw new Error('Please add a short bio of at least 20 characters.');
      await saveMediaDraft({ details: { bio: bio.trim(), interests: parsedInterests, rateTier: INITIAL_HOST_TIER.id, videoRateCredits: INITIAL_HOST_TIER.creditsPerMinute } });
    }
    if (step === 2 && !canContinueWithoutMedia({ step, mediaUploadsEnabled, isDev: isDevelopmentBuild })) {
      if (!profilePhoto?.url) throw new Error('A main profile photo is required.');
      await saveMediaDraft({ media: { profilePhoto, gallery } });
    }
    if (step === 3 && !canContinueWithoutMedia({ step, mediaUploadsEnabled, isDev: isDevelopmentBuild })) {
      if (!introVideo?.url) throw new Error('A short profile video is required.');
      await saveMediaDraft({ media: { profilePhoto, gallery, introVideo } });
    }
    if (step === 4 && !canContinueWithoutMedia({ step, mediaUploadsEnabled, isDev: isDevelopmentBuild })) {
      if (evidence.length < VERIFICATION_ACTIONS.length) throw new Error('Complete every guided verification capture.');
      await saveMediaDraft({ verification: { method: 'manual_review', evidence, status: 'captured' } });
    }
    if (step === 5) {
      if (!payoutMethod) throw new Error('Select a future payout method.');
      await saveMediaDraft({ payoutSetup: { method: payoutMethod, status: 'details_required_after_approval' } });
    }
  };

  const next = async () => {
    if(!current() || actionLock.current)return;
    actionLock.current = true;
    setBusy(true);
    try { await saveCurrentStep(); if(!current())return;setApplicationStatus('in_progress'); setStep((value) => Math.min(value + 1, STEPS.length - 1)); }
    catch (error) { if(current())Alert.alert('Complete this step', error.message); }
    finally { actionLock.current = false; if(current())setBusy(false); }
  };

  const submit = async () => {
    if(!current() || actionLock.current)return;
    actionLock.current = true;
    setBusy(true);
    try {
      await hostApplicationService.submit({ isCurrent: current });
      if(!current())return;
      setApplicationStatus('submitted');
      try { await refreshUser(); }
      catch (_) { if(current())Alert.alert('Application submitted', 'Your application was submitted. Profile refresh is unavailable; reopen your profile to retry.'); return; }
      if(!current())return;
      Alert.alert('Application submitted', 'Your evidence will be reviewed manually.');
    } catch (error) { if(current())Alert.alert('Cannot submit', error.message); }
    finally { actionLock.current = false; if(current())setBusy(false); }
  };

  if (isApprovedHost(user) || applicationStatus === 'approved') return <Screen top><FadeIn style={styles.stateHead}><IconTile icon={CheckCircle2} size={90} radius={30} iconSize={42} color="#22C55E" bg="rgba(34,197,94,0.14)" /><Text style={styles.stateTitle}>Approved Host</Text><Text style={styles.stateText}>Your Creator application has been approved.</Text></FadeIn></Screen>;
  if (['submitted','pending','under_review'].includes(applicationStatus)) return <Screen top footer={<Button variant="ghost" title="Back" onPress={() => navigation.goBack()} />}><FadeIn style={styles.stateHead}><IconTile icon={Clock} size={90} radius={30} iconSize={42} /><Text style={styles.stateTitle}>Application Under Review</Text><Text style={styles.stateText}>Your application is waiting for review. You can continue using Amira as a Consumer.</Text></FadeIn></Screen>;
  if (loading) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>;
  if (loadError) return <View style={styles.center}><Text style={styles.stateText}>Application could not be loaded.</Text><Button small title="Try again" onPress={() => setRetry(value => value + 1)} style={{ paddingHorizontal: 22 }} /><Button small variant="ghost" title="Back" onPress={() => navigation.goBack()} style={{ paddingHorizontal: 22 }} /></View>;

  const missingRequirements = getMissingCreatorRequirements({ profilePhoto, introVideo, evidence, payoutMethod });
  const mediaUnavailable = !mediaUploadsEnabled;

  const renderStep = () => {
    if (step === 0) return <><View style={styles.hero}><Gradient style={StyleSheet.absoluteFill} radius={16} /><Text style={styles.heroTag}>BECOME A HOST</Text><Text style={styles.heroTitle}>Earn from video calls and gifts</Text><Text style={styles.heroText}>Set your hours, go online when you want, and cash out to mobile money after approval.</Text></View><Text style={styles.sectionTitle}>Welcome to your host application</Text><Text style={styles.note}>You are {calculateAgeFromDob(user?.dob)}. Host applicants must be 18 or older. We will guide you through a profile, photos and a simple manual review.</Text><Text style={styles.note}>All new hosts begin at Entry level. Higher earning tiers are unlocked based on performance and account standing.</Text></>;
    if (step === 1) return <>
      <Text style={styles.label}>Short bio</Text><TextInput style={[styles.input, styles.multiline]} multiline value={bio} onChangeText={setBio} placeholder="Tell consumers what makes a conversation with you special" placeholderTextColor={COLORS.textSecondary} />
      <Text style={styles.label}>Need inspiration? Choose a template</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}>{BIO_TEMPLATES.map((template) => <Pressy key={template.id} style={styles.template} onPress={() => setBio(template.text)}><Text style={styles.templateTone}>{template.tone}</Text><Text style={styles.templateText} numberOfLines={3}>{template.text}</Text></Pressy>)}</ScrollView>
      <Text style={styles.label}>Interests ({interests.length}/10)</Text><View style={styles.gallery}>{INTERESTS.map(interest => <Pressy key={interest} accessibilityRole="checkbox" accessibilityLabel={interest} accessibilityState={{ checked: interests.includes(interest) }} disabled={busy} style={[styles.chip, interests.includes(interest) && styles.selected]} onPress={() => setInterests(previous => previous.includes(interest) ? previous.filter(value => value !== interest) : [...previous, interest].slice(0, 10))}><Text style={styles.chipText}>{interest}</Text></Pressy>)}</View>
      <Text style={styles.note}>Your bio remains editable after choosing a template.</Text>
    </>;
    if (step === 2) return <>
      <Text style={styles.sectionTitle}>Main profile photo</Text>
      {mediaUnavailable && <View style={styles.unavailableBox}><Text style={styles.unavailableTitle}>Media uploads unavailable</Text><Text style={styles.note}>Photos remain required. No placeholder will be saved.</Text></View>}
      {profilePhoto?.url && <Image source={{ uri: profilePhoto.url }} style={styles.preview} />}
      <Pressy style={styles.action} disabled={busy || mediaUnavailable} onPress={uploadMainPhoto}><ImagePlus color={COLORS.primary} /><Text style={styles.actionText}>{profilePhoto ? 'Replace main photo' : 'Choose main photo'}</Text></Pressy>
      <Text style={styles.sectionTitle}>Additional photos ({gallery.length}/4)</Text>
      <View style={styles.gallery}>{gallery.map((item) => <View key={item.path} style={styles.thumbWrap}><Image source={{ uri: item.url }} style={styles.thumb} /><Pressy style={styles.removePhoto} onPress={() => removeGalleryPhoto(item)} disabled={busy}><X color="white" size={15} /></Pressy></View>)}</View>
      {gallery.length < 4 && <Pressy style={styles.action} disabled={busy || mediaUnavailable} onPress={uploadGalleryPhoto}><ImagePlus color={COLORS.primary} /><Text style={styles.actionText}>Add gallery photo</Text></Pressy>}
    </>;
    if (step === 3) return <><Video color={COLORS.primary} size={46} /><Text style={styles.sectionTitle}>Short profile video</Text><Text style={styles.note}>Upload a clear introduction up to 30 seconds.</Text>{mediaUnavailable&&<View style={styles.unavailableBox}><Text style={styles.unavailableTitle}>Video upload unavailable</Text><Text style={styles.note}>Intro Video remains required. Please try again when uploads are available.</Text></View>}{introVideo?.url && <Text style={styles.success}>Video uploaded</Text>}<Pressy style={styles.action} disabled={busy || mediaUnavailable} onPress={uploadIntroVideo}><Video color={COLORS.primary} /><Text style={styles.actionText}>{introVideo ? 'Replace video' : 'Choose video'}</Text></Pressy></>;
    if (step === 4) return <><Camera color={COLORS.primary} size={46} /><Text style={styles.sectionTitle}>Guided live verification</Text><Text style={styles.note}>Follow each prompt so our team can review your application safely. These private captures are never used as profile photos.</Text>{mediaUnavailable&&<View style={styles.unavailableBox}><Text style={styles.unavailableTitle}>Verification capture unavailable</Text><Text style={styles.note}>Verification remains required. Please try again when uploads are available.</Text></View>}{VERIFICATION_ACTIONS.map((action, index) => { const capture = evidence.find((item) => item.order === index); return <Pressy key={action} disabled={busy || mediaUnavailable} style={[styles.verificationAction, capture && styles.completed]} onPress={() => uploadVerificationCapture(action, index)}><Text style={styles.actionText}>{action}</Text>{capture ? <CheckCircle2 color="#22C55E" /> : <Camera color={COLORS.primary} />}</Pressy>; })}</>;
    if (step === 5) return <><Text style={styles.sectionTitle}>Future payout setup</Text><Text style={styles.note}>Payouts are not active yet. Choose the method you expect to configure after approval.</Text>{['Mobile Money', 'Bank Transfer'].map((method) => <Pressy key={method} style={[styles.payout, payoutMethod === method && styles.selected]} onPress={() => setPayoutMethod(method)}><Text style={styles.actionText}>{method}</Text></Pressy>)}</>;
    return <><CheckCircle2 color={missingRequirements.length ? '#F59E0B' : COLORS.primary} size={54} /><Text style={styles.sectionTitle}>Review and submit</Text><Text style={styles.review}>Bio: {bio}</Text><Text style={styles.review}>Photos: {profilePhoto?.url ? 'Ready' : 'Required'}</Text><Text style={styles.review}>Intro Video: {introVideo?.url ? 'Ready' : 'Required'}</Text><Text style={styles.review}>Verification: {evidence.length >= VERIFICATION_ACTIONS.length ? 'Ready' : 'Required'}</Text><Text style={styles.review}>Starting level: Entry · {INITIAL_HOST_TIER.creditsPerMinute} credits/min</Text><Text style={styles.review}>Future payout method: {payoutMethod || 'Required'}</Text>{missingRequirements.length > 0 && <Text style={styles.missing}>Complete before submission: {missingRequirements.join(', ')}</Text>}<Text style={styles.note}>Your application will be reviewed by the Amira team. Approval cannot be granted from this app.</Text></>;
  };

  const continueDisabled = busy || (step === STEPS.length - 1 && missingRequirements.length > 0);
  const goBack = () => { if(!actionLock.current) { if(step)setStep(step - 1);else navigation.goBack(); } };
  return <View style={styles.container}>
    <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
      <Pressy accessibilityLabel="Previous application step" disabled={busy} onPress={goBack} style={styles.back}><ChevronLeft color={COLORS.text} size={20} /></Pressy>
      <View style={{ flex: 1 }}><Text style={styles.headerTitle}>{STEPS[step]}</Text><Text style={styles.progress}>Step {step + 1} of {STEPS.length} · {applicationStatus.replace(/_/g, ' ')}</Text></View>
    </View>
    <Steps total={STEPS.length} current={step + 1} style={{ marginHorizontal: 18, marginBottom: 6 }} />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><FadeIn key={step} from={16}>{renderStep()}</FadeIn></ScrollView>
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
      <Pressy style={[styles.next, continueDisabled && styles.nextDisabled]} disabled={continueDisabled} onPress={step === STEPS.length - 1 ? submit : next}>{busy ? <ActivityIndicator color="white" /> : <><Text style={styles.nextText}>{step === STEPS.length - 1 ? 'Submit for Review' : 'Continue'}</Text><ChevronRight color="white" size={20} /></>}</Pressy>
    </View>
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background }, center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background, gap: 10 },
  header: { paddingHorizontal: 18, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800' }, progress: { color: COLORS.textSecondary, marginTop: 2, fontSize: 12.5, textTransform: 'capitalize' },
  stateHead: { alignItems: 'center', marginTop: 80 }, stateTitle: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginTop: 18, textAlign: 'center' }, stateText: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 }, label: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 13, marginTop: 16, marginBottom: 8 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, color: COLORS.text, outlineStyle: 'none' }, multiline: { height: 110, textAlignVertical: 'top' },
  selected: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft }, template:{width:210,minHeight:105,backgroundColor:COLORS.surface,borderRadius:14,padding:13,marginRight:9,borderWidth:1.5,borderColor:COLORS.border},templateTone:{fontSize:11,fontWeight:'800',color:COLORS.primary,textTransform:'uppercase'},templateText:{color:COLORS.textSecondary,fontSize:12,lineHeight:17,marginTop:7},
  chip:{paddingHorizontal:13,paddingVertical:8,borderRadius:999,backgroundColor:COLORS.surface,borderWidth:1.5,borderColor:COLORS.border},chipText:{color:COLORS.text,fontWeight:'600',fontSize:13},
  note: { color: COLORS.textSecondary, lineHeight: 19, marginTop: 12, fontSize: 13.5 }, sectionTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  action: { minHeight: 54, backgroundColor: COLORS.surface, borderRadius: 14, paddingHorizontal: 16, marginTop: 12, flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border }, actionText: { color: COLORS.text, fontSize: 15, fontWeight: '700', flex: 1 },
  preview: { width: 150, height: 180, borderRadius: 16 }, gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, thumbWrap:{position:'relative'}, thumb: { width: 76, height: 92, borderRadius: 12 }, removePhoto:{position:'absolute',top:4,right:4,width:25,height:25,borderRadius:13,backgroundColor:'rgba(0,0,0,.65)',alignItems:'center',justifyContent:'center'}, success: { color: '#4ADE80', fontWeight: '700', marginTop: 10 },
  verificationAction: { backgroundColor: COLORS.surface, minHeight: 56, borderRadius: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginTop: 10, borderWidth: 1.5, borderColor: COLORS.border }, completed: { borderColor: '#22C55E' },
  payout: { backgroundColor: COLORS.surface, minHeight: 56, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, marginTop: 10 }, review: { color: COLORS.text, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  unavailableBox:{backgroundColor:'rgba(255,181,71,0.1)',borderRadius:14,padding:14,marginVertical:10},unavailableTitle:{color:'#FFB547',fontWeight:'800',fontSize:15},missing:{color:'#FFB547',fontWeight:'700',lineHeight:20,marginTop:14},
  hero:{borderRadius:16,padding:18,overflow:'hidden',marginTop:4},heroTag:{color:'rgba(255,255,255,0.85)',fontSize:11,fontWeight:'800',letterSpacing:1,marginBottom:4},heroTitle:{color:'#FFFFFF',fontSize:19,fontWeight:'800'},heroText:{color:'rgba(255,255,255,0.88)',marginTop:6,lineHeight:19,fontSize:13},
  footer: { paddingHorizontal: 18, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, backgroundColor: COLORS.background },
  next: { minHeight: 54, borderRadius: 999, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }, nextDisabled:{opacity:.45}, nextText: { color: 'white', fontSize: 16, fontWeight: '800' },
});
export default HostApplicationScreen;
