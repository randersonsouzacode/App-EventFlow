import React, { memo, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme/theme';
import {
  dataSelo,
  formatarHora,
  formatarPreco,
  getImagensEvento,
  isGratuito,
  rotuloRelativo,
  compartilharEvento,
} from '../utils/eventoUtils';

const IMAGE_HEIGHT = 180;

function EventCard({ item, width, isFavorito, onToggleFavorito, onPress, onOpenImageViewer }) {
  const [active, setActive] = useState(0);
  const [failedImages, setFailedImages] = useState(() => new Set());

  const images = getImagensEvento(item);
  const selo = dataSelo(item.data);
  const relativo = rotuloRelativo(item.data);
  const gratuito = isGratuito(item.preco);
  const hora = formatarHora(item.hora);

  return (
    <TouchableOpacity activeOpacity={0.95} onPress={onPress} style={[styles.card, { width }]}>
      {/* Imagem / carrossel */}
      <View style={styles.imageWrapper}>
        {images.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {images.map((uri, idx) =>
              failedImages.has(uri) ? (
                <View key={idx} style={[styles.placeholder, { width }]}>
                  <Ionicons name="image-outline" size={40} color={colors.textMuted} />
                  <Text style={styles.placeholderText}>Imagem não disponível</Text>
                </View>
              ) : (
                <TouchableOpacity key={idx} activeOpacity={0.9} onPress={() => onOpenImageViewer?.(images, idx)}>
                  <Image
                    source={{ uri }}
                    style={[styles.image, { width }]}
                    resizeMode="cover"
                    onError={() => setFailedImages(prev => new Set(prev).add(uri))}
                  />
                </TouchableOpacity>
              )
            )}
          </ScrollView>
        ) : (
          <View style={[styles.placeholder, { width }]}>
            <Ionicons name="calendar-outline" size={44} color={colors.primary} />
            <Text style={[styles.placeholderText, { color: colors.primary }]}>{item.categoria?.nome || 'Evento'}</Text>
          </View>
        )}

        {/* Selo de data */}
        {selo && (
          <View style={styles.dateSeal}>
            <Text style={styles.dateSealDay}>{selo.dia}</Text>
            <Text style={styles.dateSealMonth}>{selo.mes}</Text>
          </View>
        )}

        {/* Ações rápidas */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.roundButton} onPress={() => compartilharEvento(item)} hitSlop={8}>
            <Ionicons name="share-social-outline" size={20} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.roundButton} onPress={() => onToggleFavorito?.(item.id)} hitSlop={8}>
            <Ionicons name={isFavorito ? 'heart' : 'heart-outline'} size={20} color={isFavorito ? '#FF3B30' : '#fff'} />
          </TouchableOpacity>
        </View>

        {/* Hoje / Amanhã / Em X dias */}
        {relativo && (
          <View
            style={[
              styles.relativeBadge,
              relativo.tipo === 'hoje' && { backgroundColor: colors.danger },
              relativo.tipo === 'passado' && { backgroundColor: colors.textMuted },
            ]}
          >
            <Text style={styles.relativeText}>{relativo.texto}</Text>
          </View>
        )}

        {/* Bolinhas do carrossel */}
        {images.length > 1 && (
          <View style={styles.dots}>
            {images.map((_, i) => (
              <View key={i} style={[styles.dot, active === i && styles.dotActive]} />
            ))}
          </View>
        )}
      </View>

      {/* Conteúdo */}
      <View style={styles.content}>
        <View style={styles.rowBetween}>
          {!!item.categoria?.nome && (
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{item.categoria.nome}</Text>
            </View>
          )}
          <View style={[styles.pricePill, gratuito && styles.pricePillFree]}>
            <Text style={[styles.priceText, gratuito && styles.priceTextFree]}>{formatarPreco(item.preco)}</Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={2}>{item.nome}</Text>

        <View style={styles.metaRow}>
          {!!hora && (
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={15} color={colors.textMuted} />
              <Text style={styles.metaText}>{hora}</Text>
            </View>
          )}
          {!!item.local?.nome && (
            <View style={[styles.metaItem, { flex: 1 }]}>
              <Ionicons name="location-outline" size={15} color={colors.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>{item.local.nome}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default memo(EventCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    marginBottom: 16,
    overflow: 'hidden',
    ...shadow,
  },
  imageWrapper: { height: IMAGE_HEIGHT, backgroundColor: colors.primaryLight },
  image: { height: IMAGE_HEIGHT },
  placeholder: {
    height: IMAGE_HEIGHT,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: { marginTop: 6, color: colors.textMuted, fontWeight: '600' },
  dateSeal: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
    minWidth: 52,
    ...shadow,
  },
  dateSealDay: { fontSize: 20, fontWeight: '800', color: colors.text, lineHeight: 22 },
  dateSealMonth: { fontSize: 11, fontWeight: '700', color: colors.primary, letterSpacing: 1 },
  quickActions: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', gap: 8 },
  roundButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  relativeBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  relativeText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  dots: { position: 'absolute', bottom: 14, right: 12, flexDirection: 'row' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)', marginLeft: 4 },
  dotActive: { backgroundColor: '#fff', width: 14 },
  content: { padding: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  categoryChip: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  categoryChipText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  pricePill: { marginLeft: 'auto' },
  pricePillFree: {
    backgroundColor: colors.successLight,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  priceText: { fontWeight: '800', color: colors.text, fontSize: 15 },
  priceTextFree: { color: colors.success, fontSize: 12 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: colors.textMuted, fontSize: 13, flexShrink: 1 },
});
