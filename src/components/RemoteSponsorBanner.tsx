import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { RemoteAdItem, fetchRemoteAds } from '../lib/remoteAds';
import { Text } from './Typography';
import { C } from './UI';

export function RemoteSponsorBanner() {
  const [slides, setSlides] = useState<RemoteAdItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let alive = true;
    void fetchRemoteAds().then(res => {
      if (!alive) return;
      const list = res.hero.length > 0 ? res.hero : res.preroll;
      setSlides(list);
      setActiveIndex(0);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex(prev => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const current = slides[activeIndex % slides.length];
  const labelText = `Tài trợ · ${current.title || 'Liên Sơn Optical'}`;

  const handlePress = () => {
    if (!current.qr_url) return;
    void Linking.openURL(current.qr_url).catch(() => {});
  };

  return (
    <View style={bs.card} testID="remote-sponsor-banner">
      <View style={bs.header}>
        <Text numberOfLines={1} style={bs.label}>
          {labelText}
        </Text>
        {slides.length > 1 && (
          <View style={bs.dots}>
            {slides.map((item, idx) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Xem banner ${idx + 1}`}
                onPress={() => setActiveIndex(idx)}
                hitSlop={6}
                style={[bs.dot, idx === activeIndex % slides.length && bs.dotActive]}
              />
            ))}
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={current.title ? `Mở ${current.title}` : 'Mở trang tài trợ'}
        disabled={!current.qr_url}
        onPress={handlePress}
      >
        <Image
          source={{ uri: current.image_url }}
          style={bs.bannerImage}
          contentFit="cover"
          transition={250}
        />
      </Pressable>
    </View>
  );
}

const bs = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5DEC9',
    backgroundColor: '#FFFDF8',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  label: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '600',
    color: C.muted,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D6CEBA',
  },
  dotActive: {
    width: 14,
    backgroundColor: C.green,
  },
  bannerImage: {
    width: '100%',
    aspectRatio: 1920 / 420,
    backgroundColor: '#F3EEE1',
  },
});
