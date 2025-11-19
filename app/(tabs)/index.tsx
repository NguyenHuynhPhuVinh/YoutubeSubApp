import { useFocusEffect } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  Modal,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { WebView } from 'react-native-webview';
import YoutubePlayer from "react-native-youtube-iframe";

// --- HELPER: PARSE SRT TO JSON ---
const parseSRT = (rawText: string) => {
  if (!rawText) return [];
  const pattern = /(\d+)\n(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})\n([\s\S]*?)(?=\n\n|\n$|$)/g;
  const result = [];
  let match;

  const timeToSeconds = (timeString: string) => {
    const [h, m, s] = timeString.split(':');
    const [sec, ms] = s.split(',');
    return parseInt(h) * 3600 + parseInt(m) * 60 + parseInt(sec) + parseInt(ms) / 1000;
  };

  while ((match = pattern.exec(rawText)) !== null) {
    result.push({
      start: timeToSeconds(match[2]),
      end: timeToSeconds(match[3]),
      text: match[4].trim(),
    });
  }
  return result;
};

export default function HomeScreen() {
  // --- STATE ---
  const [mode, setMode] = useState<'BROWSE' | 'WATCH'>('BROWSE');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Data State
  const [rawSrtInput, setRawSrtInput] = useState('');
  const [subtitles, setSubtitles] = useState<any[]>([]);
  const [currentSubText, setCurrentSubText] = useState('');

  // Refs
  const playerRef = useRef<any>(null);
  const webViewRef = useRef<WebView>(null);
  const [canGoBackWeb, setCanGoBackWeb] = useState(false);

  // --- ANDROID BACK BUTTON HANDLING ---
  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        // 1. Đóng Modal nếu đang mở
        if (showModal) {
          setShowModal(false);
          return true;
        }

        // 2. Thoát chế độ xem video về lướt web
        if (mode === 'WATCH') {
          setMode('BROWSE');
          return true;
        }

        // 3. Back lịch sử WebView
        if (mode === 'BROWSE' && canGoBackWeb && webViewRef.current) {
          webViewRef.current.goBack();
          return true;
        }

        return false;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [mode, canGoBackWeb, showModal])
  );

  // --- LOGIC: DETECT YOUTUBE URL ---
  const handleNavigationStateChange = (navState: any) => {
    setCanGoBackWeb(navState.canGoBack);
    if (navState.url.includes('watch?v=')) {
      try {
        const id = navState.url.split('v=')[1].split('&')[0];
        setVideoId(id);
      } catch (e) {}
    } else {
      setVideoId(null);
    }
  };

  // --- LOGIC: SAVE SUBTITLES ---
  const handleSaveSubtitle = () => {
    const parsed = parseSRT(rawSrtInput + "\n\n");
    if (parsed.length > 0) {
      setSubtitles(parsed);
      setShowModal(false);
      setMode('WATCH');
      if (Platform.OS === 'android') {
        ToastAndroid.show('Đã nạp phụ đề thành công!', ToastAndroid.SHORT);
      }
    } else {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Nội dung SRT không hợp lệ!', ToastAndroid.SHORT);
      }
    }
  };

  // --- LOGIC: SYNC SUBTITLES LOOP ---
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (mode === 'WATCH') {
      interval = setInterval(async () => {
        if (playerRef.current) {
          try {
            const currentTime = await playerRef.current.getCurrentTime();
            const activeSub = subtitles.find(
              (s: any) => currentTime >= s.start && currentTime <= s.end
            );
            setCurrentSubText(activeSub ? activeSub.text : '');
          } catch (e) {}
        }
      }, 200);
    }
    return () => clearInterval(interval);
  }, [mode, subtitles]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#cc0000" barStyle="light-content" />

      {/* === MODE 1: BROWSER === */}
      {mode === 'BROWSE' && (
        <View style={{ flex: 1 }}>
          <WebView
            ref={webViewRef}
            source={{ uri: 'https://m.youtube.com' }}
            onNavigationStateChange={handleNavigationStateChange}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
          />

          {/* FAB Button */}
          {videoId && (
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.fab}
              onPress={() => setShowModal(true)}
            >
              <Text style={styles.fabText}>+ NHẬP SUB</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* === MODE 2: PLAYER === */}
      {mode === 'WATCH' && (
        <View style={styles.playerContainer}>
          <View style={styles.videoContainer}>
            <YoutubePlayer
              ref={playerRef}
              height={230}
              play={true}
              videoId={videoId || ''}
              forceAndroidAutoplay={true}
              initialPlayerParams={{
                preventFullScreen: true, // Quan trọng để overlay hoạt động
              }}
            />
          </View>

          {/* Subtitle Overlay */}
          <View style={styles.subtitleContainer}>
            <Text style={styles.subtitleText}>{currentSubText}</Text>
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            <Text style={{color: '#888', marginBottom: 10, textAlign: 'center'}}>
              ID: {videoId}
            </Text>
            <TouchableOpacity style={styles.btnPrimary} onPress={() => setShowModal(true)}>
              <Text style={styles.btnText}>Chỉnh sửa Sub</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnSecondary} onPress={() => setMode('BROWSE')}>
              <Text style={styles.btnTextSec}>Quay lại Web</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* === MODAL INPUT === */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Dán nội dung SRT vào đây:</Text>
              <TextInput
                style={styles.textArea}
                multiline={true}
                placeholder="1\n00:00:01,000 --> 00:00:05,000\nXin chào..."
                value={rawSrtInput}
                onChangeText={setRawSrtInput}
                textAlignVertical="top"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.modalButtons}>
                <TouchableOpacity onPress={() => setShowModal(false)} style={styles.btnCancel}>
                  <Text style={styles.btnTextSec}>HỦY</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSaveSubtitle} style={styles.btnSave}>
                  <Text style={styles.btnText}>XEM VIDEO</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  // FAB
  fab: {
    position: 'absolute', bottom: 20, right: 20,
    backgroundColor: '#FF0000',
    paddingHorizontal: 20, paddingVertical: 15,
    borderRadius: 50,
    elevation: 6, shadowColor: '#000', shadowOffset: {width:0, height:2}, shadowOpacity:0.3
  },
  fabText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

  // Player
  playerContainer: { flex: 1, backgroundColor: 'black', paddingTop: 0, justifyContent: 'center' },
  videoContainer: { height: 230, backgroundColor: '#000', width: '100%' },

  // Subtitles
  subtitleContainer: {
    position: 'absolute',
    // Căn chỉnh vị trí overlay đè lên phần dưới của video
    top: '50%', // Tương đối, sẽ cần chỉnh tùy device nếu muốn fix cứng
    marginTop: 60, // Đẩy xuống dưới player một chút hoặc đè lên
    left: 10, right: 10,
    alignItems: 'center',
    zIndex: 99
  },
  subtitleText: {
    color: '#FFEB3B',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 8,
    borderRadius: 5,
    textShadowColor: 'black', textShadowRadius: 2
  },

  // Controls
  controls: { padding: 20, marginTop: 20 },
  btnPrimary: { backgroundColor: '#FF0000', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  btnSecondary: { backgroundColor: '#ddd', padding: 12, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold' },
  btnTextSec: { color: '#333', fontWeight: 'bold' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 8, padding: 20, elevation: 10 },
  modalTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10, color: '#333' },
  textArea: {
    borderWidth: 1, borderColor: '#ccc', borderRadius: 4,
    padding: 10, backgroundColor: '#f9f9f9', height: 200, fontSize: 14,
    marginBottom: 15
  },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btnCancel: { padding: 10 },
  btnSave: { backgroundColor: '#FF0000', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 4 }
});
