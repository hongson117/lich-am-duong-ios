import { Text } from './Typography';
import React from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { DailyBookMode, PersonalData } from '../lib/personal';
import { Card, Button, Choice, Section, s } from './UI';
import { TabArtwork } from './TabArtwork';
import { NativeSettings } from './NativeSettings';
import { RemoteSponsorBanner } from './RemoteSponsorBanner';

export function ExploreScreen({
  onMindfulness,
  personal,
  onPersonal,
  nativeStatus,
  onConvert,
  onOpenMaiHoa,
  onBackup,
  onRestore,
  onInfo,
  ready,
  busy,
}: {
  onMindfulness: () => void;
  personal: PersonalData;
  onPersonal: (f: (p: PersonalData) => PersonalData) => Promise<void>;
  nativeStatus: string;
  onConvert: () => void;
  onOpenMaiHoa?: () => void;
  onBackup: () => void;
  onRestore: () => void;
  onInfo: () => void;
  ready: boolean;
  busy: boolean;
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 840;
  const mode: DailyBookMode = personal.dailyBookMode ?? 'both';
  const setBookMode = (nextMode: DailyBookMode) => {
    void onPersonal(p => ({ ...p, dailyBookMode: nextMode }));
  };

  const leftColumn = (
    <>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#EFEBDD' }}>
        <Image source={require('../../assets/logo-ui.webp')} style={{ width: 88, height: 88, borderRadius: 20 }} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.sectionTitle}>Lịch Âm Dương 2027 – Đạo Gia</Text>
          <Text style={s.small}>Gìn giữ nếp Việt,{'\n'}đón những ngày lành.</Text>
        </View>
      </Card>
      <Button secondary icon="swap-horizontal" onPress={onConvert}>
        Chuyển đổi ngày âm dương
      </Button>
      {onOpenMaiHoa && (
        <Button secondary icon="compass-outline" onPress={onOpenMaiHoa}>
          Lập quẻ Mai Hoa Dịch Số (64 quẻ)
        </Button>
      )}
      <Button secondary icon="book-outline" onPress={onMindfulness}>
        Đạo Đức Kinh (81) · Nam Hoa Kinh (33) & Sách đọc
      </Button>
      {ready && (
        <Card>
          <Text style={s.sectionTitle}>Câu chiêm nghiệm trên trang Hôm nay</Text>
          <Text style={s.body}>Chọn trộn xen kẽ 1–1 Lão – Trang hoặc đọc riêng từng bộ sách mỗi ngày.</Text>
          <Choice
            title="Trộn xen kẽ Lão Tử & Trang Tử (1–1)"
            description="Đan xen luân phiên 81 chương Đạo Đức Kinh và 33 thiên Nam Hoa Kinh."
            selected={mode === 'both'}
            onPress={() => setBookMode('both')}
          />
          <Choice
            title="Chỉ Đạo Đức Kinh (Lão Tử)"
            selected={mode === 'tao'}
            onPress={() => setBookMode('tao')}
          />
          <Choice
            title="Chỉ Nam Hoa Kinh (Trang Tử)"
            selected={mode === 'zhuangzi'}
            onPress={() => setBookMode('zhuangzi')}
          />
        </Card>
      )}
    </>
  );

  const rightColumn = (
    <>
      {ready && (
        <NativeSettings
          settings={personal.reminders}
          onSave={reminders => onPersonal(p => ({ ...p, reminders }))}
          status={nativeStatus}
        />
      )}
      <Card>
        <Text style={s.sectionTitle}>Giữ gìn dữ liệu của bạn</Text>
        <Text style={s.body}>
          {Platform.OS === 'android'
            ? 'Sao lưu ngày giỗ, sổ chuẩn bị từng năm, ghi chú chiêm nghiệm và bài đã đánh dấu. Cất tệp trong Tệp/Google Drive hoặc chuyển sang thiết bị khác.'
            : 'Sao lưu ngày giỗ, sổ chuẩn bị từng năm, ghi chú chiêm nghiệm và bài đã đánh dấu. Cất tệp trong Tệp/iCloud Drive hoặc chuyển sang thiết bị khác.'}
        </Text>
        <Button secondary icon="download-outline" onPress={onBackup} disabled={!ready || busy}>
          Sao lưu toàn bộ dữ liệu
        </Button>
        <Button secondary icon="cloud-upload-outline" onPress={onRestore} disabled={!ready || busy}>
          Khôi phục từ tệp sao lưu
        </Button>
        <Text style={s.small}>
          {Platform.OS === 'android'
            ? 'Lưu riêng trên thiết bị. Đây là sao lưu chủ động bằng tệp, chưa có đồng bộ đám mây tự động.'
            : 'Lưu riêng trên thiết bị. Đây là sao lưu chủ động bằng tệp, chưa có đồng bộ iCloud tự động.'}
        </Text>
      </Card>
      <Section title="Về ứng dụng" />
      <Button secondary icon="information-circle-outline" onPress={onInfo}>
        Quyền riêng tư & nguồn dữ liệu
      </Button>
      <RemoteSponsorBanner />
    </>
  );

  return (
    <>
      <View style={{ gap: 7 }}>
        <Text style={s.eyebrow}>NHỮNG ĐIỀU NHỎ, HỮU ÍCH MỖI NGÀY</Text>
        <Text style={s.title}>Tiện ích của bạn.</Text>
      </View>
      <TabArtwork offset={21} />
      {isWide ? (
        <View style={{ flexDirection: 'row', gap: 22, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 16 }}>{leftColumn}</View>
          <View style={{ flex: 1, gap: 16 }}>{rightColumn}</View>
        </View>
      ) : (
        <>
          {leftColumn}
          {rightColumn}
        </>
      )}
    </>
  );
}
