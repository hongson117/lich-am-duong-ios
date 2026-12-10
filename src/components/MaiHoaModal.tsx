import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from './Typography';
import { C, Card, Chip, Sheet, s } from './UI';
import { BRANCHES, CivilDate, formatDate, vietnamHour } from '../lib/calendar';
import { HexagramInfo, maiHoaHexagram } from '../data/iching';

const HOUR_SLOTS: { branch: string; hour: number; range: string }[] = [
  { branch: 'Tý', hour: 0, range: '23h–1h' },
  { branch: 'Sửu', hour: 2, range: '1h–3h' },
  { branch: 'Dần', hour: 4, range: '3h–5h' },
  { branch: 'Mão', hour: 6, range: '5h–7h' },
  { branch: 'Thìn', hour: 8, range: '7h–9h' },
  { branch: 'Tỵ', hour: 10, range: '9h–11h' },
  { branch: 'Ngọ', hour: 12, range: '11h–13h' },
  { branch: 'Mùi', hour: 14, range: '13h–15h' },
  { branch: 'Thân', hour: 16, range: '15h–17h' },
  { branch: 'Dậu', hour: 18, range: '17h–19h' },
  { branch: 'Tuất', hour: 20, range: '19h–21h' },
  { branch: 'Hợi', hour: 22, range: '21h–23h' },
];

function HexagramLines({ mask, movingLine }: { mask: number; movingLine?: number }) {
  // Display top line (6) at top down to bottom line (1)
  const lines = [6, 5, 4, 3, 2, 1];
  return (
    <View style={{ gap: 5, width: 76, paddingVertical: 4 }}>
      {lines.map(lineNum => {
        const isYang = ((mask >> (lineNum - 1)) & 1) === 1;
        const isMoving = movingLine === lineNum;
        const barColor = isMoving ? C.coral : C.ink;
        return (
          <View key={lineNum} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {isYang ? (
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: barColor }} />
            ) : (
              <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: barColor }} />
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: barColor }} />
              </View>
            )}
            <Text style={{ fontSize: 10, width: 12, color: isMoving ? C.coral : C.muted, fontWeight: isMoving ? '700' : '500' }}>
              {isMoving ? '●' : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function HexCard({
  eyebrow,
  eyebrowColor,
  hex,
  movingLine,
  bg,
}: {
  eyebrow: string;
  eyebrowColor: string;
  hex: HexagramInfo;
  movingLine?: number;
  bg: string;
}) {
  return (
    <Card style={{ backgroundColor: bg, borderColor: '#E4DCC8' }}>
      <Text style={[s.eyebrow, { color: eyebrowColor }]}>{eyebrow}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <HexagramLines mask={hex.mask} movingLine={movingLine} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[s.sectionTitle, { fontSize: 19 }]}>
            {hex.symbol} Quẻ #{hex.number} · {hex.name}
          </Text>
          <Text style={s.bodyStrong}>{hex.title}</Text>
          <Text style={s.small}>
            Thượng {hex.upper.name} ({hex.upper.nature}) · Hạ {hex.lower.name} ({hex.lower.nature})
            {movingLine ? ` · Hào ${movingLine} động` : ''}
          </Text>
        </View>
      </View>
      <Text style={[s.body, { color: C.ink }]}>{hex.advice}</Text>
    </Card>
  );
}

export function MaiHoaModal({
  date,
  initialHour = vietnamHour(),
  onClose,
}: {
  date: CivilDate;
  initialHour?: number;
  onClose: () => void;
}) {
  const [selectedHour, setSelectedHour] = useState(initialHour);
  const res = maiHoaHexagram(date, selectedHour);
  const currentBranch = BRANCHES[res.hourBranchNum - 1];

  return (
    <Sheet visible title="Lập quẻ Mai Hoa Dịch Số" onClose={onClose} dismissOnBackdrop={false}>
      <Card style={{ backgroundColor: '#F3EFE3', borderColor: '#E5DCC9' }}>
        <Text style={[s.eyebrow, { color: C.gold }]}>THỜI ĐIỂM LẬP QUẺ (64 QUẺ CHU DỊCH)</Text>
        <Text style={s.bodyStrong}>
          {formatDate(date)} · {res.lunarDay}/{res.lunarMonth} âm lịch (năm Chi {res.yearBranchName} số {res.yearBranchNum})
        </Text>
        <Text style={s.small}>
          Công thức Mai Hoa (Thiệu Khang Tiết): Thượng quái = ({res.yearBranchNum} + {res.lunarMonth} + {res.lunarDay}) % 8 = {res.primary.upper.name}; Hạ quái = (+ giờ {res.hourBranchName} số {res.hourBranchNum}) % 8 = {res.primary.lower.name}; Hào động = hào {res.movingLine}.
        </Text>
      </Card>

      <View style={{ gap: 8 }}>
        <Text style={s.fieldLabel}>Chọn canh giờ lập quẻ</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {HOUR_SLOTS.map(slot => {
            const active = currentBranch === slot.branch;
            return (
              <Pressable
                key={slot.branch}
                testID={`maihua-hour-${slot.branch}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedHour(slot.hour)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: active ? C.green : C.line,
                  backgroundColor: active ? C.green : '#fff',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#fff' : C.ink }}>
                  Giờ {slot.branch}
                </Text>
                <Text style={{ fontSize: 11, color: active ? '#E4EFE8' : C.muted }}>{slot.range}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={s.wrap}>
        <Chip color={C.green} bg={C.pale}>Chủ: {res.primary.name}</Chip>
        <Chip color={C.gold} bg="#FAF1DC">Hổ: {res.nuclear.name}</Chip>
        <Chip color={C.coral} bg={C.peach}>Biến: {res.changed.name}</Chip>
      </View>

      <HexCard
        eyebrow={`QUẺ CHỦ · HÀO ${res.movingLine} ĐỘNG`}
        eyebrowColor={C.green}
        hex={res.primary}
        movingLine={res.movingLine}
        bg="#EDF3EA"
      />
      <HexCard
        eyebrow="QUẺ HỔ · NỘI TÌNH BÊN TRONG"
        eyebrowColor={C.gold}
        hex={res.nuclear}
        bg="#FAF4E6"
      />
      <HexCard
        eyebrow="QUẺ BIẾN · XU HƯỚNG CHUYỂN BIẾN"
        eyebrowColor={C.coral}
        hex={res.changed}
        bg="#FCF2EA"
      />

      <Text style={[s.small, { fontSize: 11 }]}>
        Theo truyền thống Mai Hoa Dịch Số, quẻ dùng để soi chiếu tâm tính và cân nhắc ứng xử, mang tính tham khảo văn hóa.
      </Text>
    </Sheet>
  );
}
