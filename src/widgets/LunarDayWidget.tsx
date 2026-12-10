import { HStack, Image, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  allowsTightening,
  aspectRatio,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  resizable,
  shadow,
  shapes,
  strokeBorder,
  unredacted,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, WidgetEnvironment } from 'expo-widgets';

export type DayWidgetProps = {
  solar: string;
  day: string;
  lunar: string;
  quote: string;
  poem?: string;
  bgImage?: string;
  chapter: number;
  stale?: boolean;
};

const Layout = (props: DayWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const bg = '#0E2820';
  const color = '#FFFFFF';
  const accent = '#FFE08A';
  const subColor = '#E6F2EA';
  const textShadow = shadow({ color: '#000000EE', radius: 2, x: 0, y: 1 });
  const cardShape = shapes.roundedRectangle({ cornerRadius: 13 });
  const cardModifiers = [
    padding({ vertical: 7, horizontal: 10 }),
    background('#071B14C8', cardShape),
    strokeBorder({ content: '#FFE08A66', shape: 'roundedRectangle', cornerRadius: 13 }),
    unredacted(),
  ];
  const baseModifiers = [containerBackground(bg, 'widget'), widgetURL('lichamduong://today'), unredacted()];
  if (props?.stale) {
    return (
      <VStack modifiers={baseModifiers}>
        <Text modifiers={[foregroundStyle(color), unredacted()]}>Mở Lịch Âm Dương để cập nhật lịch</Text>
      </VStack>
    );
  }
  const rawPoem = props?.poem || props?.quote || '';
  const lines = rawPoem.split(String.fromCharCode(10)).filter(Boolean);
  const accessory = (environment.widgetFamily || '').startsWith('accessory');
  if (environment.widgetFamily === 'accessoryInline') {
    return (
      <Text modifiers={baseModifiers}>
        Âm {props?.lunar || ''} · ĐĐK Chương {props?.chapter || 1}
      </Text>
    );
  }
  if (accessory) {
    return (
      <VStack alignment="leading" spacing={2} modifiers={baseModifiers}>
        <Text modifiers={[font({ weight: 'bold', size: 12 }), lineLimit(1), unredacted()]}>
          Âm {props?.lunar || ''} · Chương {props?.chapter || 1}
        </Text>
        <Text modifiers={[font({ size: 11 }), lineLimit(2), unredacted()]}>{rawPoem}</Text>
      </VStack>
    );
  }
  if (environment.widgetFamily === 'systemSmall') {
    return (
      <ZStack modifiers={baseModifiers}>
        {props?.bgImage ? (
          <Image
            uiImage={props.bgImage}
            modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame({ width: 190, height: 190 }), unredacted()]}
          />
        ) : null}
        <VStack alignment="leading" spacing={3} modifiers={cardModifiers}>
          <HStack spacing={6}>
            <Text modifiers={[font({ size: 26, weight: 'bold', design: 'rounded' }), foregroundStyle(color), textShadow]}>
              {props?.day || ''}
            </Text>
            <VStack alignment="leading" spacing={1}>
              <Text modifiers={[font({ size: 9, weight: 'semibold' }), foregroundStyle(subColor), textShadow]}>
                {props?.solar || ''}
              </Text>
              <Text modifiers={[font({ size: 10.5, weight: 'heavy' }), foregroundStyle(accent), textShadow]}>
                Âm {props?.lunar || ''}
              </Text>
            </VStack>
          </HStack>
          <Text modifiers={[font({ size: 8.5, weight: 'heavy' }), foregroundStyle(accent), textShadow]}>
            ĐẠO ĐỨC KINH · CHƯƠNG {props?.chapter || 1}
          </Text>
          <VStack alignment="leading" spacing={1.5}>
            {lines.slice(0, 4).map((l, i) => (
              <Text
                key={i}
                modifiers={[
                  font({ size: 9.5, weight: 'semibold', design: 'serif' }),
                  lineLimit(1),
                  minimumScaleFactor(0.8),
                  allowsTightening(true),
                  foregroundStyle(color),
                  textShadow,
                ]}
              >
                {l}
              </Text>
            ))}
          </VStack>
        </VStack>
      </ZStack>
    );
  }
  return (
    <ZStack modifiers={baseModifiers}>
      {props?.bgImage ? (
        <Image
          uiImage={props.bgImage}
          modifiers={[resizable(), aspectRatio({ contentMode: 'fill' }), frame({ width: 376, height: 186 }), unredacted()]}
        />
      ) : null}
      <HStack spacing={8}>
        <VStack alignment="leading" spacing={2} modifiers={cardModifiers}>
          <Text modifiers={[font({ size: 8.5, weight: 'heavy' }), foregroundStyle(accent), textShadow]}>
            LỊCH ÂM DƯƠNG
          </Text>
          <Text modifiers={[font({ size: 36, weight: 'bold', design: 'rounded' }), foregroundStyle(color), textShadow]}>
            {props?.day || ''}
          </Text>
          <Text modifiers={[font({ size: 10, weight: 'semibold' }), foregroundStyle(subColor), textShadow]}>
            {props?.solar || ''}
          </Text>
          <Text modifiers={[font({ size: 12, weight: 'heavy' }), foregroundStyle(accent), textShadow]}>
            Âm {props?.lunar || ''}
          </Text>
        </VStack>
        <VStack alignment="leading" spacing={4} modifiers={cardModifiers}>
          <Text modifiers={[font({ size: 9.5, weight: 'heavy' }), foregroundStyle(accent), textShadow]}>
            ĐẠO ĐỨC KINH · CHƯƠNG {props?.chapter || 1}
          </Text>
          <VStack alignment="leading" spacing={2.5}>
            {lines.slice(0, 4).map((l, i) => (
              <Text
                key={i}
                modifiers={[
                  font({ size: 11.5, weight: 'semibold', design: 'serif' }),
                  lineLimit(1),
                  minimumScaleFactor(0.84),
                  allowsTightening(true),
                  foregroundStyle(color),
                  textShadow,
                ]}
              >
                {l}
              </Text>
            ))}
          </VStack>
        </VStack>
      </HStack>
    </ZStack>
  );
};

export default createWidget('LichAmDuongWidget', Layout);
