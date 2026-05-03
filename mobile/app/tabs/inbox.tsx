import { View, Text, StyleSheet } from 'react-native';
export default function InboxScreen() {
  return <View style={s.c}><Text style={s.t}>Messages 💬</Text></View>;
}
const s = StyleSheet.create({ c: { flex:1, backgroundColor:'#0A0A0F', justifyContent:'center', alignItems:'center' }, t: { color:'#FFF', fontSize:20 } });