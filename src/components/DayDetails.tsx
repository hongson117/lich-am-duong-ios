import { Text } from './Typography';
import React from 'react';
import { View } from 'react-native';
import { CivilDate, canChiDay, vietnamHour } from '../lib/calendar';
import { almanac } from '../lib/almanac';
import { daoistEventsForDate, napAmForCanChi, wellnessForHourAndTerm } from '../data/daoist-calendar';
import { dailyDirectHexagram } from '../data/iching';
import { Card, C, Chip, Icon, Button, s } from './UI';

export function DayDetails({
  date,
  hour = vietnamHour(),
  onOpenMaiHoa,
}: {
  date: CivilDate;
  hour?: number;
  onOpenMaiHoa?: () => void;
}) {
  const a = almanac(date);
  const cc = canChiDay(date);
  const napAm = napAmForCanChi(cc);
  const daoistEvents = daoistEventsForDate(date);
  const wellness = wellnessForHourAndTerm(hour, a.term);
  const directHex = dailyDirectHexagram(date);

  return (
    <>
      <Card style={{ backgroundColor: '#EDF2E8', borderColor: '#DDE6D5' }}>
        <View style={s.row}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={{ padding: 9, borderRadius: 13, backgroundColor: '#DDE8D5' }}>
              <Icon name="sparkles-outline" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.sectionTitle, { fontSize: 18 }]}>{a.label}</Text>
              <Text style={s.small}>
                Tiết {a.term.toLowerCase()} · Trực {a.officer.name} · {napAm.name} ({napAm.meaning})
              </Text>
            </View>
          </View>
        </View>
        <View style={s.divider} />
        <Text style={[s.eyebrow, { color: C.green }]}>GỢI Ý NÊN LÀM</Text>
        <View style={s.wrap}>
          {a.officer.do.map(x => (
            <Chip key={x} bg="#fff">
              {x}
            </Chip>
          ))}
        </View>
        <Text style={s.small}>Nên cân nhắc: {a.officer.avoid.join(', ').toLowerCase()}.</Text>
        <Text style={[s.small, { fontSize: 11 }]}>Theo quan niệm dân gian, chỉ mang tính tham khảo.</Text>
      </Card>

      <Card style={{ backgroundColor: '#F5EFE3', borderColor: '#E5DCC9' }}>
        <View style={s.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.eyebrow, { color: C.gold }]}>NHỊP DƯỠNG SINH ĐẠO GIA</Text>
            <Text style={s.bodyStrong}>
              {wellness.branchName} ({wellness.timeRange}) · Tiết {a.term}
            </Text>
          </View>
          <Icon name="leaf-outline" size={20} color={C.green} />
        </View>
        <Text style={[s.body, { color: C.ink }]}>{wellness.hourTip}</Text>
        <Text style={s.small}>Theo mùa: {wellness.seasonTip}</Text>
        {daoistEvents.length > 0 && (
          <View style={{ gap: 6, marginTop: 4 }}>
            <View style={s.divider} />
            <Text style={[s.eyebrow, { color: C.coral }]}>NGÀY ĐẶC BIỆT ĐẠO GIA HÔM NAY</Text>
            {daoistEvents.map(ev => (
              <View key={ev.id} style={{ gap: 2 }}>
                <Text style={s.bodyStrong}>{ev.title}</Text>
                <Text style={s.small}>{ev.description}</Text>
              </View>
            ))}
          </View>
        )}
        <Text style={[s.small, { fontSize: 11 }]}>
          Tham khảo văn hóa dưỡng sinh cổ truyền; không thay thế hướng dẫn y khoa.
        </Text>
      </Card>

      <Card style={{ backgroundColor: '#F3EFE4', borderColor: '#E4DCC8' }} testID="daily-iching-card">
        <View style={s.row}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[s.eyebrow, { color: C.gold }]}>QUẺ TRỰC NHẬT (60 QUÁI KHÍ · NGÀY {directHex.canChi.toUpperCase()})</Text>
            <Text style={[s.sectionTitle, { fontSize: 18 }]}>
              {directHex.hexagram.symbol} Quẻ {directHex.hexagram.name} · {directHex.hexagram.title}
            </Text>
          </View>
          <Chip color={C.ink} bg="#E9E2D0">#{directHex.hexagram.number}</Chip>
        </View>
        <Text style={[s.body, { color: C.ink }]}>{directHex.hexagram.advice}</Text>
        <Text style={s.small}>
          60 quẻ Trực Nhật đổi mỗi ngày theo Hoa Giáp (khác với 12 Tích Quái đổi theo tháng âm ở Lịch tháng).
        </Text>
        {onOpenMaiHoa && (
          <Button secondary icon="compass-outline" onPress={onOpenMaiHoa}>
            Lập quẻ Mai Hoa (64 quẻ theo ngày/giờ)
          </Button>
        )}
      </Card>

      <View style={[s.row, { marginTop: 5 }]}>
        <Text style={s.sectionTitle}>Giờ hoàng đạo</Text>
        <Icon name="time-outline" size={20} color={C.muted} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {a.hours.map(h => (
          <View
            key={h.name}
            style={{
              width: '31.7%',
              flexGrow: 1,
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: C.line,
              borderRadius: 15,
              padding: 12,
              gap: 5,
            }}
          >
            <Text style={s.bodyStrong}>{h.name}</Text>
            <Text style={[s.small, { fontSize: 11 }]}>{h.time}</Text>
          </View>
        ))}
      </View>
      <Text style={[s.small, { fontSize: 10 }]}>Giờ Việt Nam (UTC+7). Giờ Tý đi qua nửa đêm.</Text>
    </>
  );
}
