import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme/colors';
import { CEFR } from '../screens/cv/cvTemplates';

export function Field({ label, value, onChangeText, placeholder, multiline, keyboardType, required, hint }: {
  label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean;
  keyboardType?: any; required?: boolean; hint?: string;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}{required ? <Text style={{ color: colors.red }}> *</Text> : null}</Text>
      <TextInput
        style={[s.input, multiline && { minHeight: 84, textAlignVertical: 'top' }]}
        value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.inkFaint}
        multiline={multiline} keyboardType={keyboardType} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
      />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Group({ title, subtitle, open, onToggle, children, badge }: {
  title: string; subtitle?: string; open: boolean; onToggle: () => void; children: React.ReactNode; badge?: string;
}) {
  return (
    <View style={s.group}>
      <Pressable style={s.groupHead} onPress={onToggle}>
        <View style={{ flex: 1 }}>
          <Text style={s.groupTitle}>{title}</Text>
          {subtitle ? <Text style={s.groupSub}>{subtitle}</Text> : null}
        </View>
        {badge ? <Text style={s.badge}>{badge}</Text> : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkSoft} />
      </Pressable>
      {open ? <View style={{ padding: 14, paddingTop: 4 }}>{children}</View> : null}
    </View>
  );
}

export interface RField { key: string; label: string; multiline?: boolean; placeholder?: string; half?: boolean }

/** A list of repeatable entries (jobs, degrees, projects...). */
export function Repeater({ items, onChange, fields, blank, addLabel, ongoingKey }: {
  items: any[]; onChange: (v: any[]) => void; fields: RField[]; blank: any; addLabel: string; ongoingKey?: boolean;
}) {
  const set = (i: number, k: string, v: any) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  return (
    <View>
      {items.map((it, i) => (
        <View key={i} style={s.entry}>
          <View style={s.entryHead}>
            <Text style={s.entryNo}>Entry {i + 1}</Text>
            <Pressable hitSlop={8} onPress={() => onChange(items.filter((_, j) => j !== i))}>
              <Ionicons name="trash-outline" size={18} color={colors.red} />
            </Pressable>
          </View>
          {fields.map((f) => (
            <Field key={f.key} label={f.label} value={String(it[f.key] ?? '')} onChangeText={(t) => set(i, f.key, t)}
              multiline={f.multiline} placeholder={f.placeholder} />
          ))}
          {ongoingKey ? (
            <Pressable style={s.check} onPress={() => set(i, 'ongoing', !it.ongoing)}>
              <Ionicons name={it.ongoing ? 'checkbox' : 'square-outline'} size={20} color={colors.blue} />
              <Text style={s.checkText}>I am still here (shows "Present")</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      <Pressable style={s.add} onPress={() => onChange([...items, { ...blank }])}>
        <Ionicons name="add-circle-outline" size={18} color={colors.blue} />
        <Text style={s.addText}>{addLabel}</Text>
      </Pressable>
    </View>
  );
}

export function LevelChips({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  return (
    <View style={s.chips}>
      {CEFR.map((l) => (
        <Pressable key={l} style={[s.chip, value === l && s.chipOn]} onPress={() => onPick(l)}>
          <Text style={[s.chipText, value === l && { color: '#fff' }]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const SKILLS = [['listening', 'Listening'], ['reading', 'Reading'], ['interaction', 'Spoken interaction'], ['production', 'Spoken production'], ['writing', 'Writing']] as const;

export function Languages({ value, onChange }: { value: { mother: string; others: any[] }; onChange: (v: any) => void }) {
  const [adv, setAdv] = React.useState<Record<number, boolean>>({});
  const setLang = (i: number, patch: any) => onChange({ ...value, others: value.others.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  return (
    <View>
      <Field label="Mother tongue(s)" value={value.mother} onChangeText={(t) => onChange({ ...value, mother: t })} placeholder="e.g. Swahili" required />
      {value.others.map((l, i) => (
        <View key={i} style={s.entry}>
          <View style={s.entryHead}>
            <Text style={s.entryNo}>Language {i + 1}</Text>
            <Pressable hitSlop={8} onPress={() => onChange({ ...value, others: value.others.filter((_, j) => j !== i) })}>
              <Ionicons name="trash-outline" size={18} color={colors.red} />
            </Pressable>
          </View>
          <Field label="Language" value={l.name ?? ''} onChangeText={(t) => setLang(i, { name: t })} placeholder="e.g. English" />
          <Text style={s.label}>Overall level (CEFR)</Text>
          <LevelChips
            value={l.listening === l.reading && l.reading === l.interaction && l.interaction === l.production && l.production === l.writing ? l.listening : ''}
            onPick={(v) => setLang(i, { listening: v, reading: v, interaction: v, production: v, writing: v })}
          />
          <Pressable onPress={() => setAdv({ ...adv, [i]: !adv[i] })} style={{ marginVertical: 8 }}>
            <Text style={s.addText}>{adv[i] ? 'Hide detailed levels' : 'Set each skill separately'}</Text>
          </Pressable>
          {adv[i] && SKILLS.map(([k, label]) => (
            <View key={k} style={{ marginBottom: 6 }}>
              <Text style={s.hint}>{label}</Text>
              <LevelChips value={l[k] ?? ''} onPick={(v) => setLang(i, { [k]: v })} />
            </View>
          ))}
          <Field label="Certificate (optional)" value={l.certificate ?? ''} onChangeText={(t) => setLang(i, { certificate: t })} placeholder="e.g. IELTS 7.5" />
        </View>
      ))}
      <Pressable style={s.add} onPress={() => onChange({ ...value, others: [...value.others, { name: '', listening: '', reading: '', interaction: '', production: '', writing: '', certificate: '' }] })}>
        <Ionicons name="add-circle-outline" size={18} color={colors.blue} />
        <Text style={s.addText}>Add a language</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.ink, marginBottom: 5 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint, marginTop: 4 },
  group: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, marginBottom: 12, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 8 },
  groupTitle: { fontFamily: fonts.extraBold, fontSize: 14.5, color: colors.ink },
  groupSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  badge: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.blue, backgroundColor: colors.blueTint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, overflow: 'hidden' },
  entry: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, marginBottom: 12, backgroundColor: colors.bg },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  entryNo: { fontFamily: fonts.bold, fontSize: 12, color: colors.inkSoft },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  addText: { fontFamily: fonts.bold, fontSize: 13, color: colors.blue },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  checkText: { fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.ink },
});
