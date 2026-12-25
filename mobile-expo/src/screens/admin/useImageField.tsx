import React, { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../../theme/colors';
import { ScholarshipImageApi, resolveImageUrl } from '../../api/scholarshipImage';

const MAX_BASE64 = 6_800_000; // about 5 MB of picture

/** Admin field for the institution picture. Use: const img = useImageField(existing);
 *  render {img.fields} in the form and call `await img.save(scholarshipId)` after the scholarship is saved. */
export function useImageField(existing?: { id: string; image_url?: string | null }) {
  const current = resolveImageUrl(existing?.image_url);
  const [picked, setPicked] = useState<{ uri: string; base64: string } | null>(null);
  const [link, setLink] = useState(existing?.image_url && /^https?:\/\//i.test(existing.image_url) ? existing.image_url : '');
  const [removed, setRemoved] = useState(false);
  const [touchedLink, setTouchedLink] = useState(false);

  const choose = async () => {
    let Picker: any;
    try {
      Picker = require('expo-image-picker'); // loaded only when tapped, so older app versions are not affected
    } catch {
      Alert.alert('Update needed', 'Install the latest version of the app to choose a picture from your phone.');
      return;
    }
    try {
      const res = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.6, base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      if (!a.base64) { Alert.alert('Could not read the picture', 'Try another one.'); return; }
      if (a.base64.length > MAX_BASE64) { Alert.alert('Picture too large', 'Choose a smaller picture (under 5 MB).'); return; }
      setPicked({ uri: a.uri, base64: a.base64 });
      setRemoved(false);
      setLink('');
      setTouchedLink(false);
    } catch (e: any) {
      Alert.alert('Could not open your gallery', String(e?.message || 'Try again.'));
    }
  };

  const preview = picked ? picked.uri : removed ? null : (touchedLink ? link.trim() || null : current);
  const hasAny = !!preview;

  const save = async (scholarshipId: string) => {
    if (picked) { await ScholarshipImageApi.upload(scholarshipId, picked.base64); return; }
    if (removed) { await ScholarshipImageApi.remove(scholarshipId); return; }
    if (touchedLink) {
      const url = link.trim();
      if (url) await ScholarshipImageApi.setLink(scholarshipId, url);
      else await ScholarshipImageApi.remove(scholarshipId);
    }
  };

  const fields = (
    <View style={s.box}>
      <Text style={s.title}>Institution image</Text>
      <Text style={s.hint}>Shown on the scholarship card on Home. Without one, a drawn picture is used.</Text>
      {hasAny ? <Image source={{ uri: preview as string }} style={s.preview} resizeMode="cover" /> : (
        <View style={[s.preview, s.empty]}><Ionicons name="image-outline" size={30} color={colors.inkFaint} /></View>
      )}
      <View style={s.row}>
        <Pressable style={s.btn} onPress={choose}>
          <Ionicons name="images-outline" size={16} color="#fff" />
          <Text style={s.btnText}>{hasAny ? 'Change image' : 'Choose image'}</Text>
        </Pressable>
        {hasAny && (
          <Pressable style={s.btnOutline} onPress={() => { setPicked(null); setLink(''); setTouchedLink(false); setRemoved(true); }}>
            <Text style={s.btnOutlineText}>Remove</Text>
          </Pressable>
        )}
      </View>
      <Text style={s.label}>Or paste an image link (https)</Text>
      <TextInput
        style={s.input}
        value={link}
        onChangeText={(v) => { setLink(v); setTouchedLink(true); setPicked(null); setRemoved(false); }}
        placeholder="https://…/campus.jpg"
        placeholderTextColor={colors.inkSoft}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
    </View>
  );

  return { fields, save };
}

const s = StyleSheet.create({
  box: { marginTop: 18, marginBottom: 4 },
  title: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 2, marginBottom: 10 },
  preview: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: colors.pill },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  btn: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: 16 },
  btnText: { fontFamily: fonts.bold, fontSize: 13.5, color: '#fff' },
  btnOutline: { borderWidth: 1.5, borderColor: colors.blue, borderRadius: radius.md, paddingVertical: 9.5, paddingHorizontal: 16, justifyContent: 'center' },
  btnOutlineText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.blue },
  label: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.inkSoft, marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line,
    paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 14, color: colors.ink,
  },
});
