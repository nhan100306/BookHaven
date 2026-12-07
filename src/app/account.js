import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { accountDisplayName, supabase, useAccount } from '../services/bookhavenAuth';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';

const messages = {
  invalid_credentials: 'Email hoặc mật khẩu chưa đúng.',
  email_not_confirmed: 'Bạn cần xác nhận email trước khi đăng nhập.',
  email_address_invalid: 'Hãy nhập một địa chỉ email hợp lệ.',
  email_address_not_authorized: 'BookHaven hiện chỉ gửi email xác nhận đến địa chỉ thuộc nhóm dự án.',
  weak_password: 'Hãy chọn mật khẩu mạnh hơn.',
  user_already_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  over_email_send_rate_limit: 'Bạn vừa yêu cầu gửi nhiều email. Hãy thử lại sau.',
};

export default function AccountScreen() {
  const { mode, colors, titleFont } = useAppTheme();
  const styles = themedStyles[mode];
  const session = useAccount((state) => state.session);
  const [register, setRegister] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [connection, setConnection] = useState(null);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId || !supabase) return;
    const request = new AbortController();
    let active = true;
    const timeout = setTimeout(() => request.abort(), 3000);
    supabase.from('bookhaven_reader_data').select('item_key').eq('user_id', userId)
      .limit(1).abortSignal(request.signal).then(({ error }) => {
        if (active) setConnection({ userId, available: !error });
      }, () => {
        if (active) setConnection({ userId, available: false });
      }).finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      request.abort();
    };
  }, [userId]);

  async function submit() {
    if (!supabase || busy) return;
    setMessage('');
    if (!session && (!email.trim().includes('@') || password.length < 8)) {
      setMessage('Nhập email và mật khẩu dài ít nhất 8 ký tự.');
      return;
    }
    if (!session && register && passwordConfirmation !== password) {
      setMessage(passwordConfirmation ? 'Hai mật khẩu chưa trùng khớp.' : 'Vui lòng nhập lại mật khẩu.');
      return;
    }
    setBusy(true);
    try {
      if (session) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
        setEmail('');
        setPassword('');
        setPasswordConfirmation('');
        setDisplayName('');
        setRegister(false);
        return;
      }

      const credentials = { email: email.trim(), password };
      const { data, error } = register
        ? await supabase.auth.signUp({
          ...credentials,
          options: { data: { display_name: displayName.trim() } },
        })
        : await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;
      setPassword('');
      setPasswordConfirmation('');
      setDisplayName('');
      if (!data.session && register) {
        setRegister(false);
        setMessage('Kiểm tra hộp thư để xác nhận email, sau đó quay lại đăng nhập.');
      }
    } catch (error) {
      setMessage(messages[error?.code] ?? 'Thao tác chưa thành công. Kiểm tra kết nối rồi thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const action = session ? 'Đăng xuất' : register ? 'Tạo tài khoản' : 'Đăng nhập';
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" style={styles.link} onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={styles.linkText}>Quay lại</Text>
        </Pressable>
        <View style={styles.card}>
          <Text style={[styles.title, titleFont]}>{session ? 'Tài khoản' : action}</Text>
          {session ? (
            <>
              <Text style={styles.name}>{accountDisplayName(session.user)}</Text>
              <Text style={styles.body}>{session.user.email}</Text>
              {connection?.userId === userId && <Text style={styles.body}>
                {connection.available ? 'Đã kết nối với máy chủ đồng bộ.' : 'Chưa kết nối được dữ liệu đồng bộ. Bạn vẫn có thể đọc và lưu trên thiết bị này.'}
              </Text>}
            </>
          ) : supabase ? (
            <>
              <Text style={styles.body}>Đồng bộ vị trí đọc, dấu trang và sách yêu thích giữa các thiết bị.</Text>
              {register && (
                <TextInput accessibilityLabel="Tên hiển thị" style={styles.input} placeholder="Tên hiển thị (tùy chọn)"
                  placeholderTextColor={colors.textMuted} autoCapitalize="words" maxLength={60}
                  value={displayName} onChangeText={setDisplayName} />
              )}
              <TextInput accessibilityLabel="Email" style={styles.input} placeholder="Email" placeholderTextColor={colors.textMuted}
                autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} />
              <TextInput accessibilityLabel="Mật khẩu" style={styles.input} placeholder="Mật khẩu" placeholderTextColor={colors.textMuted}
                autoCapitalize="none" autoComplete={register ? 'new-password' : 'current-password'} secureTextEntry
                value={password} onChangeText={setPassword} onSubmitEditing={register ? undefined : submit} />
              {register && (
                <TextInput accessibilityLabel="Nhập lại mật khẩu" style={styles.input} placeholder="Nhập lại mật khẩu"
                  placeholderTextColor={colors.textMuted} autoCapitalize="none" autoComplete="new-password" secureTextEntry
                  value={passwordConfirmation} onChangeText={setPasswordConfirmation} onSubmitEditing={submit} />
              )}
            </>
          ) : <Text style={styles.body}>BookHaven chưa cấu hình máy chủ tài khoản.</Text>}
          {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
          {supabase && (
            <Pressable accessibilityRole="button" disabled={busy} style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit}>
              <Text style={styles.buttonText}>{busy ? 'Đang xử lý…' : action}</Text>
            </Pressable>
          )}
          {!session && supabase && (
            <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => {
              setRegister(!register);
              setPasswordConfirmation('');
              setMessage('');
            }}>
              <Text style={styles.linkText}>{register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 20, gap: 16 },
  card: { padding: 20, gap: 14, borderRadius: 20, backgroundColor: colors.cardPaper },
  title: { fontSize: 27, color: colors.textPrimary },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  body: { color: colors.textSecondary, lineHeight: 21 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, borderColor: colors.borderSoft, color: colors.textPrimary },
  button: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.action },
  buttonText: { color: colors.onAction, fontWeight: '700' },
  link: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  linkText: { color: colors.accentBrown, fontWeight: '600' },
}));
