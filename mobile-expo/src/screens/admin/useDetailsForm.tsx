import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../../theme/colors';
import { ScholarshipDetails, ScholarshipInfoApi } from '../../api/scholarshipInfo';

const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
const commas = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);

/** Admin editor for the Request Info page. Use: const det = useDetailsForm(existing?.id);
 *  render {det.fields} in the form, then call `await det.save(scholarshipId)` after the scholarship is saved. */
export function useDetailsForm(id?: string) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [intro, setIntro] = useState('');
  const [disciplines, setDisciplines] = useState('');
  const [funding, setFunding] = useState('');
  const [period, setPeriod] = useState('');
  const [fee, setFee] = useState('');
  const [academic, setAcademic] = useState('');
  const [language, setLanguage] = useState('');
  const [interview, setInterview] = useState('Not confirmed');
  const [documents, setDocuments] = useState('');
  const [process, setProcess] = useState('');
  const [crucial, setCrucial] = useState('');
  const [confidence, setConfidence] = useState<'high' | 'medium' | 'low'>('high');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!id) { setLoaded(true); return; }
    let off = false;
    ScholarshipInfoApi.get(id).then((s) => {
      const d: ScholarshipDetails | null = s.details;
      if (off || !d) return;
      setIntro(d.intro || '');
      setDisciplines((d.disciplines || []).join(', '));
      setFunding(d.funding || '');
      setPeriod(d.period || '');
      setFee(d.fee || '');
      setAcademic(d.academic || '');
      setLanguage((d.language || []).map((l) => `${l.test}: ${l.score}`).join('\n'));
      setInterview(d.interview || 'Not confirmed');
      setDocuments((d.documents || []).join('\n'));
      setProcess((d.process || []).join('\n'));
      setCrucial((d.crucial || []).join('\n'));
      setConfidence(d.confidence || 'high');
      if (d.intro) setOpen(true);
    }).catch(() => {}).finally(() => { if (!off) setLoaded(true); });
    return () => { off = true; };
  }, [id]);

  const mark = <T,>(set: (v: T) => void) => (v: T) => { setTouched(true); set(v); };

  const save = async (scholarshipId: string) => {
    if (!touched) return;   // untouched form: never overwrite existing details
    await ScholarshipInfoApi.saveDetails(scholarshipId, {
      intro: intro.trim(),
      disciplines: commas(disciplines),
      funding: funding.trim(),
      period: period.trim(),
      fee: fee.trim(),
      academic: academic.trim(),
      language: lines(language).map((r) => {
        const i = r.indexOf(':');
        return i > 0 ? { test: r.slice(0, i).trim(), score: r.slice(i + 1).trim() } : { test: r, score: '' };
      }),
      interview,
      documents: lines(documents),
      process: lines(process),
      crucial: lines(crucial),
      confidence,
    });
  };

  const box = (v: string, set: (t: string) => void, ph: string, h = 90) => (
    <TextInput style={[st.input, { height: h, textAlignVertical: 'top' }]} value={v} onChangeText={mark(set)}
      placeholder={ph} placeholderTextColor={colors.inkFaint} multiline />
  );
  const one = (v: string, set: (t: string) => void, ph: string) => (
    <TextInput style={st.input} value={v} onChangeText={mark(set)} placeholder={ph} placeholderTextColor={colors.inkFaint} />
  );

  const fields = (
    <View style={st.wrap}>
      <Pressable style={st.head} onPress={() => setOpen(!open)}>
        <Ionicons name="document-text-outline" size={18} color={colors.blue} />
        <Text style={st.headText}>Request Info page (requirements & details)</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkSoft} />
      </Pressable>
      {open && (
        <View>
          <Text style={st.hint}>
            This is what students see after tapping Request Info. Leave a box empty if you do not know it. Only enter facts you have checked on the official website.
            {!loaded ? ' Loading saved details…' : ''}
          </Text>
          <Text style={st.label}>Introduction</Text>
          {box(intro, setIntro, 'Two or three sentences: what the scholarship is and who it is for', 110)}
          <Text style={st.label}>Disciplines offered (comma separated)</Text>
          {one(disciplines, setDisciplines, 'e.g. Engineering, Public Health, Data Science')}
          <Text style={st.label}>Funding involved</Text>
          {box(funding, setFunding, 'What is covered: tuition, stipend, flights, insurance…', 70)}
          <Text style={st.label}>Application period</Text>
          {one(period, setPeriod, 'e.g. Opens August, closes 15 November')}
          <Text style={st.label}>Application fee</Text>
          {one(fee, setFee, 'e.g. No fee, or $50')}
          <Text style={st.label}>Academic requirements</Text>
          {box(academic, setAcademic, 'Degree, grades, work experience, nationality or age rules…', 100)}
          <Text style={st.label}>Language requirements (one per line, Test: score)</Text>
          {box(language, setLanguage, 'IELTS: 6.5 overall\nTOEFL iBT: 90', 70)}
          <Text style={st.label}>Interview</Text>
          <View style={st.pickerWrap}>
            <Picker selectedValue={interview} onValueChange={(v) => mark(setInterview)(v as string)}>
              {['Not confirmed', 'Required', 'Not required', 'Possible'].map((x) => <Picker.Item key={x} label={x} value={x} />)}
            </Picker>
          </View>
          <Text style={st.label}>Required documents (one per line)</Text>
          {box(documents, setDocuments, 'Passport\nAcademic transcripts\nStatement of purpose', 120)}
          <Text style={st.label}>Application process (one step per line)</Text>
          {box(process, setProcess, 'Create an account on the portal\nUpload documents\nSubmit before the deadline', 120)}
          <Text style={st.label}>Important to know (one per line)</Text>
          {box(crucial, setCrucial, 'Return-home rule, one application per year, nomination needed…', 90)}
          <Text style={st.label}>How sure are you of these details?</Text>
          <View style={st.pickerWrap}>
            <Picker selectedValue={confidence} onValueChange={(v) => mark(setConfidence)(v as 'high' | 'medium' | 'low')}>
              <Picker.Item label="High (checked on the official site)" value="high" />
              <Picker.Item label="Medium" value="medium" />
              <Picker.Item label="Low (students will see a confirm-on-official-site note)" value="low" />
            </Picker>
          </View>
        </View>
      )}
    </View>
  );

  return { fields, save };
}

const st = StyleSheet.create({
  wrap: { marginTop: 22, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, backgroundColor: colors.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headText: { flex: 1, fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, marginTop: 10, lineHeight: 17 },
  label: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.inkSoft, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: colors.grayTint, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 14, color: colors.ink, borderWidth: 1, borderColor: colors.line },
  pickerWrap: { backgroundColor: colors.grayTint, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
});
