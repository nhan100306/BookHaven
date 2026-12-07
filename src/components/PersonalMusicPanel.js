import React, { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useAudioPlayerStatus } from 'expo-audio';
import { usePersonalMusic } from '../context/PersonalMusicContext';
import { MAX_ACCOUNT_TRACK_BYTES } from '../services/accountMusic';
import readingMusic from '../data/readingMusic';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';

export default function PersonalMusicPanel() {
  const { colors, mode: themeMode } = useAppTheme();
  const styles = themedStyles[themeMode];
  const { player, activeTrack, personalTracks, audioPlayIntent, volume, setVolume, loopEnabled, shuffleEnabled,
    libraryMessage, importing, addPersonalTracks, removeTrack, chooseTrack, togglePlayback, toggleLoop, toggleShuffle,
    userId, guestTracksAvailable, copyGuestTracks, refreshLibrary,
  } = usePersonalMusic();
  useFocusEffect(useCallback(() => {
    if (userId) refreshLibrary();
  }, [refreshLibrary, userId]));
  const status = useAudioPlayerStatus(player);
  const audioIsPlaying = Boolean(activeTrack && !status.error && (audioPlayIntent ?? status.playing));
  const toggle = () => togglePlayback(Boolean(status.error));

  const handleSuggestedTrackPress = (track) => {
    if (activeTrack?.id === track.id) toggle();
    else chooseTrack(track);
  };

  const seekTo = (value) => player.seekTo(value);
  const formatTime = (seconds = 0) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

  const renderLocalTrack = (track) => {
    const playing = activeTrack?.id === track.id && audioIsPlaying;
    const trackLabel = !userId ? 'Trên thiết bị' : track.synced ? 'Đã đồng bộ'
      : track.size > MAX_ACCOUNT_TRACK_BYTES ? 'Trên thiết bị · Vượt giới hạn 50 MB' : 'Chờ đồng bộ';
    return (
      <TouchableOpacity key={track.id} style={styles.trackRow} accessibilityRole="button" onPress={() => handleSuggestedTrackPress(track)}>
        <View style={[styles.trackIcon, playing && styles.trackIconActive]}>
          <Ionicons name={playing ? 'pause' : 'musical-notes'} size={17} color={playing ? '#FFF8EF' : colors.accentBrown} />
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>{track.name}</Text>
          <Text style={styles.rowSub}>{playing ? 'Đang phát' : trackLabel}</Text>
        </View>
        <TouchableOpacity onPress={(event) => { event.stopPropagation(); removeTrack(track); }} accessibilityLabel={'Xóa ' + track.name}>
          <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const shuffleButton = (
    <TouchableOpacity
      style={[styles.shuffleButton, shuffleEnabled && styles.shuffleButtonActive]}
      accessibilityRole="button"
      accessibilityLabel={shuffleEnabled ? 'Tắt phát ngẫu nhiên' : 'Phát ngẫu nhiên'}
      accessibilityState={{ selected: shuffleEnabled }}
      onPress={toggleShuffle}
    >
      <Ionicons name="shuffle" size={16} color={colors.accentBrown} />
      <Text style={styles.shuffleText}>{shuffleEnabled ? 'Ngẫu nhiên đang bật' : 'Phát ngẫu nhiên'}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.panel}>
      <TouchableOpacity style={styles.uploadCard} activeOpacity={0.85} disabled={importing} onPress={addPersonalTracks}>
        <View style={styles.uploadIcon}><Ionicons name="cloud-upload-outline" size={22} color={colors.accentBrown} /></View>
        <View style={styles.rowText}><Text style={styles.rowTitle}>Tải nhạc từ thiết bị</Text><Text style={styles.rowSub}>MP3, M4A, WAV · Chọn một hoặc nhiều tệp</Text></View>
        <Ionicons name="add-circle" size={23} color={colors.accentAmber} />
      </TouchableOpacity>
      {userId && guestTracksAvailable && (
        <TouchableOpacity accessibilityRole="button" style={styles.shuffleButton} disabled={importing} onPress={copyGuestTracks}>
          <Text style={styles.shuffleText}>Chép nhạc đã lưu trên thiết bị vào tài khoản</Text>
        </TouchableOpacity>
      )}

      {libraryMessage ? <Text accessibilityLiveRegion="polite" style={styles.libraryMessage}>{libraryMessage}</Text> : null}

      {activeTrack ? (
        <View style={styles.personalPlayer}>
          <Text style={styles.nowLabelLight}>{audioIsPlaying ? 'ĐANG PHÁT' : 'BẢN ĐÃ CHỌN'}</Text>
          <Text style={styles.personalTrackTitle} numberOfLines={1}>{activeTrack.name}</Text>
          <PlayerControls styles={styles} playing={audioIsPlaying} canPlay onToggle={toggle} onBack={() => player.seekTo(Math.max(0, (status.currentTime || 0) - 15))} onForward={() => player.seekTo(Math.min(status.duration || Infinity, (status.currentTime || 0) + 15))} />
          <View style={styles.playbackModes}>
            {shuffleButton}
            <TouchableOpacity style={styles.loopButton} onPress={toggleLoop} accessibilityLabel={loopEnabled ? 'Tắt phát lặp' : 'Bật phát lặp'}>
              <Ionicons name="repeat" size={16} color={loopEnabled ? '#F5C078' : 'rgba(255,248,239,0.58)'} />
              <Text style={[styles.loopLabel, loopEnabled && styles.loopLabelActive]}>{loopEnabled ? 'Phát lặp đang bật' : 'Phát lặp đang tắt'}</Text>
            </TouchableOpacity>
          </View>
          <SeekBar styles={styles} currentTime={status.currentTime || 0} duration={status.duration || 0} onSeek={seekTo} formatTime={formatTime} />
          {status.error ? <Text accessibilityLiveRegion="polite" style={styles.playbackError}>Không phát được bản nhạc. Hãy thử lại hoặc chọn bản khác.</Text> : null}
        </View>
      ) : shuffleButton}

      <View style={styles.listHeading}><Text style={styles.sectionTitle}>Nhạc không lời gợi ý</Text><Text style={styles.trackCount}>{readingMusic.length} bản</Text></View>
      {readingMusic.map((track) => (
        <TouchableOpacity key={track.id} style={styles.trackRow} activeOpacity={0.8} onPress={() => handleSuggestedTrackPress(track)}>
          <View style={[styles.trackIcon, activeTrack?.id === track.id && audioIsPlaying && styles.trackIconActive]}><Ionicons name={activeTrack?.id === track.id && audioIsPlaying ? 'pause' : 'musical-notes'} size={17} color={activeTrack?.id === track.id && audioIsPlaying ? '#FFF8EF' : colors.accentBrown} /></View>
          <View style={styles.rowText}><Text style={styles.rowTitle} numberOfLines={1}>{track.name}</Text><Text style={styles.rowSub}>{activeTrack?.id === track.id && audioIsPlaying ? 'Đang phát' : track.mood}</Text></View>
          <Ionicons name={activeTrack?.id === track.id && audioIsPlaying ? 'pause-circle' : 'play-circle'} size={24} color={colors.accentAmber} />
        </TouchableOpacity>
      ))}

      <View style={styles.listHeading}><Text style={styles.sectionTitle}>Nhạc của bạn</Text><Text style={styles.trackCount}>{personalTracks.length} bản nhạc</Text></View>
      {personalTracks.length ? personalTracks.map(renderLocalTrack) : (
        <View style={styles.emptyCard}>
          <Ionicons name="musical-notes-outline" size={23} color={colors.accentAmber} />
          <Text style={styles.emptyTitle}>Danh sách đang trống</Text>
          <Text style={styles.emptyText}>Bạn có thể thêm nhạc từ thiết bị hoặc chọn một bản gợi ý ở trên.</Text>
        </View>
      )}

      <View style={styles.volumeCard}>
        <View style={styles.volumeHead}><Ionicons name="volume-medium-outline" size={18} color={colors.accentBrown} /><Text style={styles.volumeLabel}>Âm lượng</Text><Text style={styles.volumeValue}>{Math.round(volume * 100)}%</Text></View>
        <Slider minimumValue={0} maximumValue={1} step={0.01} value={volume} onValueChange={setVolume} minimumTrackTintColor={colors.accentAmber} maximumTrackTintColor={colors.borderSoft} thumbTintColor={colors.accentAmber} />
        <Text style={styles.backgroundHint}>{userId
          ? 'Tệp nhạc tối đa 50 MB được đồng bộ riêng vào tài khoản. Nhạc từ thiết bị khác cần mạng để phát.'
          : 'Nhạc tải lên được lưu trên thiết bị. Đăng nhập để đồng bộ nhạc giữa các thiết bị.'}</Text>
      </View>
    </View>
  );
}

function PlayerControls({ styles, playing, canPlay, onToggle, onBack, onForward }) {
  return (
    <View style={styles.controls}>
      <TouchableOpacity disabled={!canPlay} style={styles.skipButton} onPress={onBack} accessibilityLabel="Lùi nhạc 15 giây"><Ionicons name="play-skip-back" size={19} color={canPlay ? '#FAF6F0' : 'rgba(250,246,240,0.45)'} /></TouchableOpacity>
      <TouchableOpacity disabled={!canPlay} style={styles.playButton} onPress={onToggle} accessibilityLabel={playing ? 'Tạm dừng nhạc' : 'Phát nhạc'}><Ionicons name={playing ? 'pause' : 'play'} size={25} color="#3B2618" /></TouchableOpacity>
      <TouchableOpacity disabled={!canPlay} style={styles.skipButton} onPress={onForward} accessibilityLabel="Tiến nhạc 15 giây"><Ionicons name="play-skip-forward" size={19} color={canPlay ? '#FAF6F0' : 'rgba(250,246,240,0.45)'} /></TouchableOpacity>
    </View>
  );
}

function SeekBar({ styles, currentTime, duration, onSeek, formatTime }) {
  return (
    <View style={styles.seekWrap}>
      <Slider minimumValue={0} maximumValue={Math.max(duration, 1)} value={Math.min(currentTime, duration || 0)} onSlidingComplete={onSeek} minimumTrackTintColor="#F5C078" maximumTrackTintColor="rgba(255,255,255,0.26)" thumbTintColor="#FFF4E3" />
      <View style={styles.seekTimes}><Text style={styles.seekText}>{formatTime(currentTime)}</Text><Text style={styles.seekText}>{formatTime(duration)}</Text></View>
    </View>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  panel: { width: '100%' },
  libraryMessage: { color: colors.accentBrown, fontSize: 12, marginTop: 8 },
  sectionTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 17 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', gap: 24, marginTop: 13 },
  skipButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  playButton: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5B071' },
  seekWrap: { width: '100%', marginTop: 7 },
  seekTimes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  seekText: { color: 'rgba(255,248,239,0.72)', fontSize: 9 },
  personalPlayer: { backgroundColor: colors.playerBg, borderRadius: 16, padding: 13, marginTop: 11 },
  nowLabelLight: { color: '#E2B675', fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  personalTrackTitle: { color: '#FFF8EF', fontSize: 13, fontWeight: '800', marginTop: 4 },
  playbackError: { color: '#F8E2BE', fontSize: 12, marginTop: 8 },
  playbackModes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 },
  shuffleButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, minHeight: 42, paddingHorizontal: 12, marginTop: 4, borderRadius: 12, backgroundColor: colors.cardPaper, borderColor: colors.borderSoft, borderWidth: 1 },
  shuffleButtonActive: { backgroundColor: colors.cardInset, borderColor: colors.accentAmber },
  shuffleText: { color: colors.accentBrown, fontSize: 12, fontWeight: '700' },
  loopButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, minHeight: 42, paddingHorizontal: 10, marginTop: 4, borderRadius: 12, backgroundColor: 'rgba(255,248,239,0.1)' },
  loopLabel: { color: 'rgba(255,248,239,0.68)', fontSize: 9, fontWeight: '700' },
  loopLabelActive: { color: '#F5C078' },
  rowText: { flex: 1 },
  rowTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  rowSub: { color: colors.textSecondary, fontSize: 9, marginTop: 3 },
  emptyCard: { alignItems: 'center', gap: 7, backgroundColor: colors.cardPaper, padding: 22, borderRadius: 16, marginTop: 9, borderWidth: 1, borderColor: colors.borderSoft },
  emptyTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: 10, textAlign: 'center', lineHeight: 15 },
  uploadCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.cardInset, padding: 14, borderRadius: 16, marginTop: 15 },
  uploadIcon: { width: 39, height: 39, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardPaper, borderRadius: 12 },
  listHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 19, marginBottom: 8 },
  trackCount: { fontSize: 10, color: colors.textMuted },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: colors.cardPaper, marginBottom: 8 },
  trackIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardInset },
  trackIconActive: { backgroundColor: colors.action },
  volumeCard: { backgroundColor: colors.cardInset, borderRadius: 16, padding: 13, marginTop: 13 },
  volumeHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  volumeLabel: { flex: 1, color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  volumeValue: { color: colors.accentAmber, fontSize: 11, fontWeight: '800' },
  backgroundHint: { color: colors.textSecondary, fontSize: 9, marginTop: 3 },
}));
