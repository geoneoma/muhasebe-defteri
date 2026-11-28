import { StyleSheet } from 'react-native';
import { fonts, space, radius, size, num } from './theme';
export const common = (c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  pad: { padding: space.lg, paddingBottom: 120 },
  title: { color: c.text, fontFamily: fonts.extra, fontSize: 24, marginBottom: space.lg },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md },
  muted: { color: c.muted, fontFamily: fonts.medium, fontSize: size.body },
  caption: { color: c.muted, fontFamily: fonts.regular, fontSize: size.caption },
  text: { color: c.text, fontFamily: fonts.medium, fontSize: size.body },
  amount: { color: c.text, fontFamily: fonts.bold, fontSize: size.title, ...num },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { backgroundColor: c.surface2, color: c.text, borderRadius: radius.md, padding: space.md, fontFamily: fonts.bold, fontSize: 18, ...num },
  btn: { backgroundColor: c.income, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  btnText: { color: '#0F1626', fontFamily: fonts.bold, fontSize: size.body },
  chip: { backgroundColor: c.surface2, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: space.lg },
});
