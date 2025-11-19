import { StyleSheet, Text, View } from 'react-native';

export default function TabTwoScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hướng dẫn sử dụng</Text>
      <Text style={styles.step}>1. Vào tab Home để lướt YouTube.</Text>
      <Text style={styles.step}>2. Chọn một video bất kỳ.</Text>
      <Text style={styles.step}>3. Đợi nút "+ NHẬP SUB" màu đỏ hiện lên.</Text>
      <Text style={styles.step}>4. Copy nội dung file .SRT và dán vào ô nhập liệu.</Text>
      <Text style={styles.step}>5. Bấm "XEM VIDEO" và thưởng thức!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, color: '#cc0000' },
  step: { fontSize: 16, marginBottom: 10, lineHeight: 24 },
});
