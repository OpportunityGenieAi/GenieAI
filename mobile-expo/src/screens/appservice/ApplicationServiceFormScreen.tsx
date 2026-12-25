import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { AppRequest, ApplicationServiceApi, DocKind } from '../../api/applicationService';

const LEVELS = ['High school', "Bachelor's (undergraduate)", "Master's", 'PhD', 'Other'];
const DOCS: { kind: DocKind; label: string; required?: boolean }[] = [
  { kind: 'cv', label: 'CV / Resume', required: true },
  { kind: 'motivation', label: 'Motivation letter' },
  { kind: 'sop', label: 'Statement of purpose' },
  { kind: 'language', label: 'IELTS / TOEFL certificate' },
  { kind: 'other', label: 'Other document' },
];

export default function ApplicationServiceFormScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const id: string = route.params?.id;

  const [req, setReq] = useState<AppRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState('');
  const [level, setLevel] = useState(LEVELS[1]);
  const [interest, setInterest] = useState('');
  const [schol, setSchol] = useState('');
  const [ielts, setIelts] = useState('');
  const [toefl, setToefl] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    try {
      const rows = await ApplicationServiceApi.mine();
      setReq(rows.find((r) => r.id === id) ?? null);
    } catch { /* keep what we have */ }
    setLoading(false);
  }, [id]);

  // Reload when the student comes back from the browser upload page.
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const hasCv = !!req?.files.some((f) => f.kind === 'cv');

  const send = async () => {
    if (!name.trim() || !age.trim() || !country.trim() || !interest.trim() || !schol.trim()) {
      Alert.alert('Almost there', 'Please fill in your name, age, country, what you want to study and the scholarships you are interested in.');
      return;
    }
    if (!hasCv) {
      Alert.alert('Your CV is needed', 'Please upload your CV first (tap "Upload documents"), then come back and tap Refresh.');
      return;
    }
    setSending(true);
    try {
      await ApplicationServiceApi.submit(id, {
        full_name: name, email, age, country, education_level: level, study_interest: interest,
        scholarships_interested: schol, ielts_score: ielts, toefl_score: toefl, message,
      });
      setDone(true);
    } catch (e: any) {
      Alert.alert('Could not send', String(e?.message ?? 'Please try again.'));
    }
    setSending(false);
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  if (done || req?.status === 'submitted') {
    return (
      <View style={s.doneWrap}>
        <View style={s.doneIcon}><Ionicons name="checkmark" size={40} color="#fff" /></View>
        <Text style={s.doneTitle}>You're all set!</Text>
        <Text style={s.doneBody}>
          We've received your details and documents. We'll analyse your profile and email the scholarships you qualify for to {email || 'you'}. Then you tell us which ones to apply for, and we get them done within your week.
        </Text>
        <Pressable style={s.btn} onPress={() => navigation.popToTop()}><Text style={s.btnText}>Back to my profile</Text></Pressable>
      </View>
    );
  }

  if (!req) {
    return (
      <View style={s.doneWrap}>
        <Text style={s.doneTitle}>Request not found</Text>
        <Text style={s.doneBody}>We could not find this request on your account. If you paid, please contact info@opportunitygenie.org.</Text>
      </View>
    );
  }

  const Field = (label: string, value: string, set: (v: string) => void, extra: any = {}) => (
    <>
      <Text style={s.label}>{label}</Text>
      <TextInput style={[s.input, extra.multiline && { minHeight: 90, textAlignVertical: 'top' }]} value={value} onChangeText={set}
        placeholderTextColor={colors.inkFaint} {...extra} />
    </>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 22, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        <View style={s.paid}>
          <Ionicons name="checkmark-circle" size={20} color={colors.green} />
          <Text style={s.paidText}>Payment received · One-Week Application Service</Text>
        </View>
        <Text style={s.intro}>Tell us about yourself so we can find the right scholarships for you. It takes about 5 minutes. Please do not enter any passwords.</Text>

        <View style={s.card}>
          {Field('Full name', name, setName, { placeholder: 'Your full name' })}
          {Field('Email (we send your results here)', email, setEmail, { keyboardType: 'email-address', autoCapitalize: 'none', placeholder: 'you@example.com' })}
          {Field('Age', age, setAge, { keyboardType: 'number-pad', maxLength: 2, placeholder: 'e.g. 24' })}
          {Field('Country', country, setCountry, { placeholder: 'e.g. Kenya' })}

          <Text style={s.label}>Level of education</Text>
          <View style={s.pickerWrap}>
            <Picker selectedValue={level} onValueChange={(v) => setLevel(v as string)}>
              {LEVELS.map((l) => <Picker.Item key={l} label={l} value={l} />)}
            </Picker>
          </View>

          {Field('What do you want to study, and where?', interest, setInterest, { multiline: true, placeholder: 'e.g. MSc Public Health in Europe' })}
          {Field('Scholarships you are interested in', schol, setSchol, { multiline: true, placeholder: 'List them, or write "not sure, please suggest"' })}
          {Field('IELTS score (if you have one)', ielts, setIelts, { placeholder: 'e.g. 7.0 overall' })}
          {Field('TOEFL score (if required)', toefl, setToefl, { placeholder: 'e.g. 95' })}
          {Field('Message to us (optional)', message, setMessage, { multiline: true, placeholder: 'Anything we should know' })}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Your documents</Text>
          <Text style={s.cardSub}>Your CV is required. Add your motivation letter and statement of purpose if you have them. PDF or Word, up to 5 MB each.</Text>
          {DOCS.map((d) => {
            const f = req.files.find((x) => x.kind === d.kind);
            return (
              <View key={d.kind} style={s.doc}>
                <Ionicons name={f ? 'checkmark-circle' : 'ellipse-outline'} size={19} color={f ? colors.green : colors.inkFaint} />
                <View style={{ flex: 1 }}>
                  <Text style={s.docLabel}>{d.label}{d.required ? ' *' : ''}</Text>
                  <Text style={s.docState} numberOfLines={1}>{f ? f.filename : 'Not uploaded'}</Text>
                </View>
              </View>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Pressable style={[s.outline, { flex: 1 }]} onPress={() => Linking.openURL(ApplicationServiceApi.uploadUrl(req.upload_token))}>
              <Ionicons name="cloud-upload-outline" size={16} color={colors.blue} />
              <Text style={s.outlineText}>Upload documents</Text>
            </Pressable>
            <Pressable style={s.outline} onPress={refresh}>
              <Ionicons name="refresh" size={16} color={colors.blue} />
              <Text style={s.outlineText}>Refresh</Text>
            </Pressable>
          </View>
          <Text style={s.hint}>This opens a secure page in your browser. After uploading, come back here and tap Refresh.</Text>
        </View>

        <Pressable style={[s.btn, sending && { opacity: 0.6 }]} disabled={sending} onPress={send}>
          {sending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Confirm and send</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  paid: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E8F6EF', borderRadius: radius.md, padding: 12, marginBottom: 12 },
  paidText: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink, flex: 1 },
  intro: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.inkSoft, lineHeight: 20, marginBottom: 14 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 18, marginBottom: 16, ...shadow.card },
  cardTitle: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.ink },
  cardSub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 2, marginBottom: 8, lineHeight: 18 },
  label: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.inkSoft, marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
  pickerWrap: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  docLabel: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.ink },
  docState: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, marginTop: 1 },
  outline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.blue, borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: 14 },
  outlineText: { fontFamily: fonts.bold, fontSize: 13, color: colors.blue },
  hint: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint, marginTop: 10, lineHeight: 16 },
  btn: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', alignSelf: 'stretch' },
  btnText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  doneWrap: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  doneIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontFamily: fonts.extraBold, fontSize: 21, color: colors.ink },
  doneBody: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center', lineHeight: 21, marginBottom: 10 },
});
