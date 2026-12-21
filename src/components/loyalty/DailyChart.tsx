import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from './ui';
import { colors } from '../../styles/theme';

const HEIGHT = 120;

/** One measure per day as columns. Touch a column to read that day; the total shows otherwise. */
export default function DailyChart({
  title,
  totalLabel,
  points,
  format,
}: {
  title: string;
  totalLabel: string;
  points: Array<{ label: string; value: number }>;
  format: (value: number) => string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked === null ? null : points[picked];
  const max = Math.max(...points.map(p => p.value), 1);
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const gap = points.length > 40 ? 1 : 2;
  return (
    <Card>
      <View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.value}>{format(day ? day.value : total)}</Text>
        <Text style={styles.label}>{day ? day.label : totalLabel}</Text>
      </View>
      <View style={[styles.plot, { gap }]}>
        {points.map((p, i) => (
          <Pressable
            key={p.label}
            style={styles.slot}
            onPress={() => setPicked(i === picked ? null : i)}
            accessibilityRole="button"
            accessibilityLabel={`${p.label}: ${format(p.value)}`}
          >
            <View
              style={[
                styles.bar,
                { height: p.value ? Math.max(3, (p.value / max) * HEIGHT) : 0 },
                picked !== null && picked !== i && styles.barQuiet,
              ]}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.axis}>
        <Text style={styles.label}>{points[0]?.label}</Text>
        <Text style={styles.label}>{points[points.length - 1]?.label}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700', color: '#5C6B68' },
  value: { fontSize: 24, fontWeight: '800', color: colors.text },
  label: { fontSize: 12, color: '#5C6B68' },
  plot: {
    height: HEIGHT,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDark,
  },
  slot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 24,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: '#0F8378',
  },
  barQuiet: { opacity: 0.35 },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -6,
  },
});
