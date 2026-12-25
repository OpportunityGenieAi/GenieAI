import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, FlatList, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useScholarships } from '../../context/ScholarshipContext';
import { BuildBody, CV_FALLBACK_PRICE, CV_SKU, CheckResult, CvApi, CvOrderInfo, DocType, GenResult, Purpose } from '../../api/cv';
import { CV_TEMPLATES, CvData, DOC_TYPES, PROFESSIONS, emptyCv } from './cvTemplates';
import { Field, Group, Languages, Repeater } from '../../components/cvForm';

const STEPS = ['Type', 'Purpose', 'Template', 'Details', 'Review'];
const PHOTO_IDS = new Set(['cv_slate', 'cv_teal', 'eu_classic', 'eu_sidebar', 'eu_modern', 'rs_side', 'rs_banner']);
const tokenOf = (p: any): string | undefined => p?.purchaseToken ?? p?.purchaseTokenAndroid;
const ENTRY = { title: '', dates: '', details: '' };
const ENTRY_FIELDS = [
  { key: 'title', label: 'Title' }, { key: 'dates', label: 'Dates / year', placeholder: 'e.g. 2022' },
  { key: 'details', label: 'Details (optional)', multiline: true },
];

export default function CvBuilderScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const scholarships = useScholarships();
  const { width } = useWindowDimensions();

  const [step, setStep] = useState(0);
  const [docType, setDocType] = useState<DocType | null>(null);
  const [profession, setProfession] = useState('');
  const [otherTarget, setOtherTarget] = useState('');
  const [scholarship, setScholarship] = useState<{ name: string; details: string } | null>(null);
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [cv, setCv] = useState<CvData>(() => emptyCv((user as any)?.name ?? '', (user as any)?.email ?? ''));
  const [pubText, setPubText] = useState('');
  const [open, setOpen] = useState<string>('personal');
  const [photo, setPhoto] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [format, setFormat] = useState<'pdf' | 'docx'>('pdf');

  const [price, setPrice] = useState(CV_FALLBACK_PRICE);
  const [order, setOrder] = useState<CvOrderInfo | null>(null);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GenResult | null>(null);

  const bodyRef = useRef<BuildBody | null>(null);
  const iapRef = useRef<any>(null);

  const kind: Purpose['kind'] = scholarship || profession === 'Scholarship' ? 'scholarship' : profession === 'Internship' ? 'internship' : profession === 'Other' ? 'other' : 'job';
  const templates = useMemo(() => CV_TEMPLATES.filter((t) => t.kind === docType), [docType]);
  const tpl = CV_TEMPLATES.find((t) => t.id === templateId);

  const set = <K extends keyof CvData>(k: K, v: CvData[K]) => setCv((c) => ({ ...c, [k]: v }));
  const setP = (k: string, v: string) => setCv((c) => ({ ...c, personal: { ...c.personal, [k]: v } }));

  const buildBody = (fmt: 'pdf' | 'docx', orderId?: string): BuildBody => ({
    template_id: templateId, doc_type: docType as DocType, format: fmt, show_photo: showPhoto && !!photo && PHOTO_IDS.has(templateId), order_id: orderId,
    purpose: {
      kind, profession: profession === 'Scholarship' || profession === 'Other' || profession === 'Internship' ? profession : profession,
      scholarship_name: scholarship?.name, scholarship_details: scholarship?.details, target_course: otherTarget || undefined,
    },
    data: {
      ...cv,
      personal: { ...cv.personal, links: cv.personal.links.map((x) => x.trim()).filter(Boolean), photo_b64: showPhoto ? photo ?? undefined : undefined },
      publications: pubText.split('\n').map((x) => x.trim()).filter(Boolean),
    },
  });

  // ---- Google Play + existing paid orders
  useEffect(() => {
    let upd: any; let err: any; let alive = true;
    CvApi.orders().then((o) => { if (alive && o[0]) setOrder(o[0]); }).catch(() => {});
    (async () => {
      try {
        const iap: any = require('expo-iap');
        iapRef.current = iap;
        await iap.initConnection();
        upd = iap.purchaseUpdatedListener(async (purchase: any) => {
          if (purchase?.productId !== CV_SKU) return;
          try {
            const token = tokenOf(purchase);
            if (!token) throw new Error('No purchase token found.');
            const o = await CvApi.verify(token, purchase.productId);
            await iap.finishTransaction({ purchase, isConsumable: true });
            setOrder(o);
            await runGenerate(o.order_id, bodyRef.current?.format ?? 'pdf');
          } catch (e: any) {
            setBusy(false);
            Alert.alert('We could not confirm your payment yet', String(e?.message ?? e) + '\n\nIf you were charged, reopen this screen in a minute. Your payment will be restored automatically.');
          }
        });
        err = iap.purchaseErrorListener((e: any) => {
          setBusy(false);
          if (/cancel/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`)) return;
          Alert.alert('Payment not completed', String(e?.message ?? 'Please try again.'));
        });
        const res: any[] = (await iap.fetchProducts({ skus: [CV_SKU], type: 'in-app' })) ?? [];
        const p = res.find((x) => (x?.id ?? x?.productId) === CV_SKU);
        if (alive && p?.displayPrice) setPrice(p.displayPrice);
      } catch { /* the standard price stays */ }
    })();
    return () => { alive = false; upd?.remove?.(); err?.remove?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 0 && !busy) { setStep(step - 1); return true; }
      return false;
    });
    return () => sub.remove();
  }, [step, busy]);

  const runGenerate = async (orderId: string, fmt: 'pdf' | 'docx') => {
    setBusy(true);
    try {
      const base = bodyRef.current ?? buildBody(fmt, orderId);
      const r = await CvApi.generate({ ...base, format: fmt, order_id: orderId });
      setResult(r);
      setOrder((o) => (o ? { ...o, uses_left: r.uses_left } : o));
      setStep(5);
    } catch (e: any) {
      Alert.alert('Could not build your document', String(e?.message ?? 'Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    bodyRef.current = buildBody(format, order?.order_id);
    if (order && order.uses_left > 0) { runGenerate(order.order_id, format); return; }
    setBusy(true);
    try {
      await iapRef.current?.requestPurchase({ type: 'in-app', request: { google: { skus: [CV_SKU] } } });
    } catch (e: any) {
      setBusy(false);
      if (!/cancel/i.test(String(e?.message ?? ''))) Alert.alert('Payment not started', String(e?.message ?? 'Please try again.'));
    }
  };

  const pickPhoto = async () => {
    try {
      const IP: any = require('expo-image-picker');
      const perm = await IP.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo access to add a picture.'); return; }
      const r = await IP.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true });
      if (r.canceled || !r.assets?.[0]?.base64) return;
      if (r.assets[0].base64.length > 1_900_000) { Alert.alert('Photo too large', 'Please choose a smaller photo.'); return; }
      setPhoto(r.assets[0].base64); setShowPhoto(true);
    } catch { Alert.alert('Photo not available', 'Photo picking needs the latest version of the app.'); }
  };

  const missing = (): string[] => {
    const m: string[] = [];
    const p = cv.personal; const e = cv.education[0] ?? {};
    if (!p.full_name.trim()) m.push('Full name');
    if (!/\S+@\S+\.\S+/.test(p.email)) m.push('A valid email');
    if (!p.phone.trim()) m.push('Phone number');
    if (!p.location.trim()) m.push('Location');
    if (!p.nationality.trim()) m.push('Nationality');
    if (!String(e.title ?? '').trim() || !String(e.institution ?? '').trim()) m.push('At least one education entry (title and institution)');
    if (!cv.languages.mother.trim()) m.push('Mother tongue');
    if (!cv.skills.technical.trim()) m.push('Technical / domain skills');
    return m;
  };

  const next = () => {
    if (step === 0 && !docType) return Alert.alert('Choose one', 'Pick CV, Europass CV or Resume.');
    if (step === 1 && !profession && !scholarship) return Alert.alert('Choose one', 'Pick your profession, internship, scholarship or other.');
    if (step === 1 && profession === 'Other' && !otherTarget.trim()) return Alert.alert('Tell us more', 'Write the job or purpose you are applying for.');
    if (step === 2 && !templateId) return Alert.alert('Choose a template', 'Swipe through the templates and tap "Use this template".');
    if (step === 3) {
      const m = missing();
      if (m.length) return Alert.alert('Almost there', 'Please fill in:\n\n• ' + m.join('\n• '));
      setCheck(null);
      CvApi.check(buildBody(format)).then(setCheck).catch(() => {});
    }
    setStep(step + 1);
  };

  const list = scholarships.items.filter((x: any) => !query || String(x.name).toLowerCase().includes(query.toLowerCase())).slice(0, 60);
  const cardW = Math.min(width * 0.62, 280);

  // ------------------------------------------------------------ steps
  const renderType = () => (
    <View>
      <Text style={s.h}>What do you want to create?</Text>
      {DOC_TYPES.map((d) => (
        <Pressable key={d.key} style={[s.opt, docType === d.key && s.optOn]} onPress={() => { setDocType(d.key); if (tpl && tpl.kind !== d.key) setTemplateId(''); }}>
          <Ionicons name={d.icon as any} size={26} color={docType === d.key ? colors.blue : colors.inkSoft} />
          <View style={{ flex: 1 }}>
            <Text style={s.optTitle}>{d.title}</Text>
            <Text style={s.optBody}>{d.body}</Text>
          </View>
          {docType === d.key && <Ionicons name="checkmark-circle" size={22} color={colors.blue} />}
        </Pressable>
      ))}
    </View>
  );

  const renderPurpose = () => (
    <View>
      <Text style={s.h}>What is it for?</Text>
      <Text style={s.p}>We reorder your achievements to fit this, using only what you write.</Text>
      <View style={s.chips}>
        {PROFESSIONS.map((p) => (
          <Pressable key={p} style={[s.chip, profession === p && s.chipOn]} onPress={() => { setProfession(p); if (p !== 'Scholarship') setScholarship(null); }}>
            <Text style={[s.chipText, profession === p && { color: '#fff' }]}>{p}</Text>
          </Pressable>
        ))}
      </View>
      {profession === 'Scholarship' && (
        <View style={{ marginTop: 14 }}>
          <Pressable style={s.pick} onPress={() => setPicker(true)}>
            <Ionicons name="school-outline" size={20} color={colors.blue} />
            <Text style={[s.pickText, !scholarship && { color: colors.inkFaint }]} numberOfLines={2}>{scholarship ? scholarship.name : 'Choose a specific scholarship (optional)'}</Text>
            {scholarship ? <Pressable hitSlop={8} onPress={() => setScholarship(null)}><Ionicons name="close-circle" size={20} color={colors.inkFaint} /></Pressable> : <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />}
          </Pressable>
          <Field label="Course or programme you are applying for (optional)" value={otherTarget} onChangeText={setOtherTarget} placeholder="e.g. MSc Public Health" />
        </View>
      )}
      {profession === 'Other' && <View style={{ marginTop: 14 }}><Field label="What job or purpose?" value={otherTarget} onChangeText={setOtherTarget} placeholder="e.g. Hotel receptionist" required /></View>}
    </View>
  );

  const renderTemplates = () => (
    <View>
      <Text style={s.h}>Choose a template</Text>
      <Text style={s.p}>Swipe left or right to see them all.</Text>
      <FlatList
        horizontal data={templates} keyExtractor={(t) => t.id} showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + 14} decelerationRate="fast" style={{ marginHorizontal: -22 }}
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 6 }}
        renderItem={({ item }) => (
          <View style={[s.tcard, { width: cardW }, templateId === item.id && s.tcardOn]}>
            <Image source={item.image} style={{ width: '100%', aspectRatio: 0.707, borderRadius: 8, backgroundColor: '#fff' }} resizeMode="contain" />
            <Text style={s.tname}>{item.name}</Text>
            <Text style={s.tblurb}>{item.blurb}</Text>
            <Pressable style={[s.use, templateId === item.id && { backgroundColor: colors.green }]} onPress={() => setTemplateId(item.id)}>
              <Text style={s.useText}>{templateId === item.id ? 'Selected' : 'Use this template'}</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );

  const g = (key: string) => ({ open: open === key, onToggle: () => setOpen(open === key ? '' : key) });
  const renderForm = () => (
    <View>
      <Text style={s.h}>Your details</Text>
      <Text style={s.p}>Aim for about 500 to 800 words in total. Be specific: numbers, tools and results.</Text>

      <Group title="1. Personal information" subtitle="Required" badge="Required" {...g('personal')}>
        <Field label="Full name" value={cv.personal.full_name} onChangeText={(t) => setP('full_name', t)} required />
        <Field label="Email address" value={cv.personal.email} onChangeText={(t) => setP('email', t)} keyboardType="email-address" required />
        <Field label="Phone (with country code)" value={cv.personal.phone} onChangeText={(t) => setP('phone', t)} keyboardType="phone-pad" placeholder="+254..." required />
        <Field label="Location (city and country)" value={cv.personal.location} onChangeText={(t) => setP('location', t)} required />
        <Field label="Nationality / citizenship" value={cv.personal.nationality} onChangeText={(t) => setP('nationality', t)} required />
        <Field label="Date of birth (optional)" value={cv.personal.dob} onChangeText={(t) => setP('dob', t)} placeholder="e.g. 12 March 2000" />
        <Field label="Professional links (optional)" value={cv.personal.links.join('\n')} onChangeText={(t) => setCv((c) => ({ ...c, personal: { ...c.personal, links: t.split('\n') } }))} multiline
          hint="LinkedIn, GitHub, Google Scholar, ORCID or portfolio. One per line." />
      </Group>

      <Group title="2. Profile" subtitle="Target and short bio" {...g('profile')}>
        <Field label="Target programme or career objective" value={cv.profile.target} onChangeText={(t) => set('profile', { ...cv.profile, target: t })} placeholder="e.g. MSc in Public Health" />
        <Field label="Summary (3 to 4 sentences)" value={cv.profile.summary} onChangeText={(t) => set('profile', { ...cv.profile, summary: t })} multiline
          hint="Leave blank and we will write a short one from your education and skills." />
      </Group>

      <Group title="3. Education and training" subtitle="Most important for scholarships" badge="Required" {...g('education')}>
        <Repeater items={cv.education} onChange={(v) => set('education', v)} addLabel="Add education" ongoingKey
          blank={{ title: '', institution: '', location: '', start: '', end: '', ongoing: false, grade: '', thesis: '', honors: '' }}
          fields={[
            { key: 'title', label: 'Degree / qualification' }, { key: 'institution', label: 'Institution' }, { key: 'location', label: 'City, country' },
            { key: 'start', label: 'Start', placeholder: 'e.g. 2018' }, { key: 'end', label: 'End or expected', placeholder: 'e.g. 2022' },
            { key: 'grade', label: 'GPA / final grade and scale', placeholder: 'e.g. 3.8 / 4.0 or First Class Honours' },
            { key: 'thesis', label: 'Thesis / capstone (optional)' }, { key: 'honors', label: 'Coursework and honours (optional)', multiline: true },
          ]} />
      </Group>

      <Group title="4. Language skills" subtitle="CEFR levels A1 to C2" badge="Required" {...g('lang')}>
        <Languages value={cv.languages} onChange={(v) => set('languages', v)} />
      </Group>

      <Group title="5. Work experience and internships" subtitle="Include internships and assistantships" {...g('exp')}>
        <Repeater items={cv.experience} onChange={(v) => set('experience', v)} addLabel="Add experience" ongoingKey
          blank={{ title: '', employer: '', location: '', start: '', end: '', ongoing: false, bullets: '' }}
          fields={[
            { key: 'title', label: 'Job title / role' }, { key: 'employer', label: 'Employer' }, { key: 'location', label: 'City, country' },
            { key: 'start', label: 'Start', placeholder: 'e.g. Jan 2023' }, { key: 'end', label: 'End', placeholder: 'e.g. Dec 2023' },
            { key: 'bullets', label: 'Responsibilities and achievements', multiline: true, placeholder: 'One per line. Focus on impact, tools and results.' },
          ]} />
      </Group>

      <Group title="6. Research, publications and projects" subtitle="High value for scholarships" {...g('res')}>
        <Text style={s.sub}>Research projects</Text>
        <Repeater items={cv.research} onChange={(v) => set('research', v)} addLabel="Add research project" blank={ENTRY} fields={ENTRY_FIELDS} />
        <Field label="Publications / conference papers" value={pubText} onChangeText={setPubText} multiline hint="One per line: title, journal or conference, year, DOI or link." />
        <Text style={s.sub}>Academic or technical projects</Text>
        <Repeater items={cv.projects} onChange={(v) => set('projects', v)} addLabel="Add project" blank={ENTRY} fields={ENTRY_FIELDS} />
      </Group>

      <Group title="7. Digital and technical skills" subtitle="Separate with commas" badge="Required" {...g('skills')}>
        <Field label="Technical / domain skills" value={cv.skills.technical} onChangeText={(t) => set('skills', { ...cv.skills, technical: t })} multiline placeholder="e.g. Python, Data analysis, Lab techniques" required />
        <Field label="Software and tools" value={cv.skills.tools} onChangeText={(t) => set('skills', { ...cv.skills, tools: t })} multiline placeholder="e.g. Microsoft Office, LaTeX, SPSS, Git" />
        <Field label="Soft / organisational skills (optional)" value={cv.skills.soft} onChangeText={(t) => set('skills', { ...cv.skills, soft: t })} multiline placeholder="e.g. Leadership, Public speaking" />
      </Group>

      <Group title="8. More sections that help" subtitle="Optional" {...g('more')}>
        <Text style={s.sub}>Honours, grants and previous scholarships</Text>
        <Repeater items={cv.honors} onChange={(v) => set('honors', v)} addLabel="Add award" blank={ENTRY} fields={ENTRY_FIELDS} />
        <Text style={s.sub}>Volunteering and community leadership</Text>
        <Repeater items={cv.volunteering} onChange={(v) => set('volunteering', v)} addLabel="Add volunteering" blank={ENTRY} fields={ENTRY_FIELDS} />
        <Text style={s.sub}>Certifications and workshops</Text>
        <Repeater items={cv.certifications} onChange={(v) => set('certifications', v)} addLabel="Add certificate" blank={ENTRY} fields={ENTRY_FIELDS} />
        <Text style={s.sub}>Conferences and seminars</Text>
        <Repeater items={cv.conferences} onChange={(v) => set('conferences', v)} addLabel="Add event" blank={ENTRY} fields={ENTRY_FIELDS} />
        <Field label="Referees" value={cv.referees} onChangeText={(t) => set('referees', t)} multiline placeholder="Name, title, institution, email, phone. Or: Available upon request" />
      </Group>
    </View>
  );

  const renderReview = () => (
    <View>
      <Text style={s.h}>Review and download</Text>
      <View style={s.sum}>
        <Text style={s.sumLine}><Text style={s.b}>Document: </Text>{DOC_TYPES.find((d) => d.key === docType)?.title}</Text>
        <Text style={s.sumLine}><Text style={s.b}>For: </Text>{scholarship ? `${scholarship.name} (scholarship)` : profession === 'Other' ? otherTarget : profession}</Text>
        <Text style={s.sumLine}><Text style={s.b}>Template: </Text>{tpl?.name}</Text>
      </View>

      <View style={[s.sum, { backgroundColor: check && (check.under_min || check.trimmed) ? '#FFF7E6' : colors.card }]}>
        {!check ? <ActivityIndicator color={colors.blue} /> : (
          <>
            <Text style={s.sumLine}><Text style={s.b}>Length: </Text>about {check.words} words (target {check.min} to {check.max})</Text>
            {check.under_min && <Text style={s.warn}>This is shorter than 500 words. Add more detail about your achievements, projects or skills for a stronger CV. We never add facts for you.</Text>}
            {check.trimmed && <Text style={s.warn}>It was over 800 words, so the least relevant optional details were left out to keep it concise.</Text>}
            {!check.under_min && !check.trimmed && <Text style={s.ok}>Good length.</Text>}
          </>
        )}
      </View>

      {tpl && PHOTO_IDS.has(tpl.id) && (
        <View style={s.sum}>
          <Text style={s.b}>Profile photo (optional)</Text>
          {photo ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
              <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={{ width: 56, height: 56, borderRadius: 28 }} />
              <Pressable style={s.chip} onPress={() => setShowPhoto(!showPhoto)}><Text style={s.chipText}>{showPhoto ? 'Photo on' : 'Photo off'}</Text></Pressable>
              <Pressable onPress={pickPhoto}><Text style={s.link}>Change</Text></Pressable>
            </View>
          ) : (
            <Pressable style={[s.chip, { alignSelf: 'flex-start', marginTop: 8 }]} onPress={pickPhoto}><Text style={s.chipText}>Add a photo</Text></Pressable>
          )}
        </View>
      )}

      <Text style={[s.b, { marginTop: 6, marginBottom: 8 }]}>Download as</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['pdf', 'docx'] as const).map((f) => (
          <Pressable key={f} style={[s.fmt, format === f && s.optOn]} onPress={() => setFormat(f)}>
            <Ionicons name={f === 'pdf' ? 'document-outline' : 'document-text-outline'} size={22} color={format === f ? colors.blue : colors.inkSoft} />
            <Text style={s.optTitle}>{f === 'pdf' ? 'PDF' : 'Word'}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable style={[s.pay, busy && { opacity: 0.6 }]} disabled={busy} onPress={pay}>
        {busy ? <ActivityIndicator color="#fff" /> : (
          <Text style={s.payText}>{order && order.uses_left > 0 ? `Generate my ${format === 'pdf' ? 'PDF' : 'Word file'} (paid)` : `Pay ${price} and generate`}</Text>
        )}
      </Pressable>
      <Text style={s.fine}>
        {order && order.uses_left > 0
          ? `You have already paid. ${order.uses_left} download${order.uses_left === 1 ? '' : 's'} left on this payment.`
          : 'One-time payment through Google Play, not a subscription. It covers a few downloads, so you can switch between PDF and Word.'}
      </Text>
    </View>
  );

  const renderDone = () => (
    <View style={{ alignItems: 'center' }}>
      <View style={[s.doneIcon]}><Ionicons name="checkmark" size={38} color="#fff" /></View>
      <Text style={s.h}>Your document is ready</Text>
      <Text style={[s.p, { textAlign: 'center' }]}>{result?.filename}</Text>
      {result?.under_min && <Text style={s.warn}>It is under 500 words. You can add more detail and generate it again.</Text>}
      <Pressable style={[s.pay, { alignSelf: 'stretch' }]} onPress={() => result && Linking.openURL(CvApi.downloadUrl(result.download_path))}>
        <Text style={s.payText}>Download {result?.filename?.endsWith('.pdf') ? 'PDF' : 'Word file'}</Text>
      </Pressable>
      <Text style={s.fine}>The file downloads through your browser into your Downloads folder. The link works for 7 days.</Text>
      {order && order.uses_left > 0 && (
        <Pressable style={[s.pay, { alignSelf: 'stretch', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.blue }]} disabled={busy}
          onPress={() => { const other = result?.filename?.endsWith('.pdf') ? 'docx' : 'pdf'; setFormat(other); bodyRef.current = buildBody(other, order.order_id); runGenerate(order.order_id, other); }}>
          {busy ? <ActivityIndicator color={colors.blue} /> : <Text style={[s.payText, { color: colors.blue }]}>Also get it as {result?.filename?.endsWith('.pdf') ? 'Word' : 'PDF'} ({order.uses_left} left)</Text>}
        </Pressable>
      )}
      <Pressable style={{ padding: 16 }} onPress={() => setStep(3)}><Text style={s.link}>Edit my details and generate again</Text></Pressable>
      <Pressable onPress={() => navigation.goBack()}><Text style={s.link}>Done</Text></Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {step < 5 && (
        <View style={s.progress}>
          {STEPS.map((t, i) => (
            <View key={t} style={{ flex: 1 }}>
              <View style={[s.bar, i <= step && { backgroundColor: colors.blue }]} />
              <Text style={[s.stepLabel, i === step && { color: colors.blue, fontFamily: fonts.bold }]}>{t}</Text>
            </View>
          ))}
        </View>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
        {step === 0 && renderType()}
        {step === 1 && renderPurpose()}
        {step === 2 && renderTemplates()}
        {step === 3 && renderForm()}
        {step === 4 && renderReview()}
        {step === 5 && renderDone()}
      </ScrollView>
      {step < 5 && (
        <View style={s.bottom}>
          {step > 0 ? <Pressable style={s.back} disabled={busy} onPress={() => setStep(step - 1)}><Text style={s.backText}>Back</Text></Pressable> : <View style={{ flex: 1 }} />}
          {step < 4 && <Pressable style={s.nextBtn} onPress={next}><Text style={s.nextText}>{step === 2 ? 'Continue' : 'Next'}</Text></Pressable>}
        </View>
      )}

      <Modal visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 40 }}>
          <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TextInput style={[s.search]} placeholder="Search scholarships" placeholderTextColor={colors.inkFaint} value={query} onChangeText={setQuery} />
            <Pressable onPress={() => setPicker(false)}><Text style={s.link}>Close</Text></Pressable>
          </View>
          <FlatList data={list} keyExtractor={(i: any) => i.id} contentContainerStyle={{ padding: 16 }}
            ListEmptyComponent={<Text style={s.p}>No scholarships found.</Text>}
            renderItem={({ item }: any) => (
              <Pressable style={s.row} onPress={() => { setScholarship({ name: item.name, details: String(item.blurb ?? item.description ?? item.summary ?? '').slice(0, 600) }); setPicker(false); }}>
                <Text style={s.rowText}>{item.name}</Text>
              </Pressable>
            )} />
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: 22, paddingTop: 14 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 4 },
  stepLabel: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.inkFaint, textAlign: 'center' },
  h: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.ink, marginBottom: 6 },
  p: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginBottom: 14 },
  sub: { fontFamily: fonts.extraBold, fontSize: 12.5, color: colors.ink, marginTop: 6, marginBottom: 8 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.lg, padding: 16, marginTop: 12 },
  optOn: { borderColor: colors.blue, backgroundColor: colors.blueTint },
  optTitle: { fontFamily: fonts.extraBold, fontSize: 14.5, color: colors.ink },
  optBody: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 99, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 13, marginBottom: 12 },
  pickText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, color: colors.ink },
  tcard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.line, padding: 10, marginRight: 14, ...shadow.card },
  tcardOn: { borderColor: colors.blue },
  tname: { fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink, marginTop: 10 },
  tblurb: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkSoft, marginTop: 2 },
  use: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', marginTop: 10 },
  useText: { fontFamily: fonts.bold, fontSize: 13.5, color: '#fff' },
  sum: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 14, marginBottom: 12 },
  sumLine: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.ink, marginBottom: 3, lineHeight: 19 },
  b: { fontFamily: fonts.extraBold, color: colors.ink, fontSize: 13.5 },
  warn: { fontFamily: fonts.regular, fontSize: 12.5, color: '#9A5B00', marginTop: 4, lineHeight: 18 },
  ok: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.green },
  fmt: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14 },
  pay: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: 18 },
  payText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  fine: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint, textAlign: 'center', marginTop: 10, lineHeight: 16 },
  link: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.blue, textAlign: 'center' },
  doneIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, padding: 16, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line },
  back: { flex: 1, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingVertical: 14, alignItems: 'center', backgroundColor: colors.card },
  backText: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.ink },
  nextBtn: { flex: 2, borderRadius: radius.md, backgroundColor: colors.blue, paddingVertical: 14, alignItems: 'center' },
  nextText: { fontFamily: fonts.bold, fontSize: 14.5, color: '#fff' },
  search: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
});
