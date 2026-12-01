import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, TouchableOpacity, Image, ScrollView, Dimensions, Modal, RefreshControl } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme/theme';
import { getEventos } from '../services/eventosService';
import { getFavoritos, toggleFavorito } from '../services/favoritosService';
import { getCategorias } from '../services/categoriasService';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';
import SkeletonCard from '../components/SkeletonCard';

const DEFAULT_REGION = {
  latitude: -23.55052,
  longitude: -46.633308,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [eventos, setEventos] = useState([]);
  const [search, setSearch] = useState('');
  const [menuVisible, setMenuVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState(false);
  const [mapRegion, setMapRegion] = useState(null);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [imageViewerImages, setImageViewerImages] = useState([]);
  const [imageViewerIndex, setImageViewerIndex] = useState(0);
  const [favoritos, setFavoritos] = useState([]);
  const [filterVisible, setFilterVisible] = useState(false);
  const [filters, setFilters] = useState({
    dateFilter: 'todos', // 'todos', 'hoje', 'semana', 'mes'
    gratuito: false,
    maxPreco: 1000,
    categorias: []
  });
  const [categorias, setCategorias] = useState([]);
  const isFocused = useIsFocused();
  const isMounted = useRef(true);
  const loadingRef = useRef(false);
  const pendingReloadRef = useRef(false);
  const reloadRef = useRef(null);

  const { width } = Dimensions.get('window');
  const cardWidth = width - 32; // padding de 16 de cada lado

  const primeiroNome = (user?.nome || '').trim().split(' ')[0];

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (isFocused) {
      loadFavoritos();
      loadCategorias();
    }
  }, [isFocused]);

  // Busca com debounce + recarrega quando os filtros mudam ou a tela volta ao foco
  useEffect(() => {
    if (!isFocused) return;
    const delaySearch = setTimeout(() => {
      loadEventos();
    }, 300);
    return () => clearTimeout(delaySearch);
  }, [search, filters, isFocused]);

  const loadFavoritos = async () => {
    try {
      const favs = await getFavoritos();
      if (isMounted.current) setFavoritos(Array.isArray(favs) ? favs : []);
    } catch (error) {
      console.error('Erro ao carregar favoritos:', error);
      if (isMounted.current) setFavoritos([]);
    }
  };

  const loadCategorias = async () => {
    try {
      const cats = await getCategorias();
      if (isMounted.current) setCategorias(Array.isArray(cats) ? cats : []);
    } catch (error) {
      console.error('Erro ao carregar categorias:', error);
      if (isMounted.current) setCategorias([]);
    }
  };

  const loadEventos = async ({ isRefresh = false } = {}) => {
    if (!isMounted.current) return;
    if (loadingRef.current) {
      // Já tem uma busca rodando: recarrega de novo quando ela terminar
      pendingReloadRef.current = true;
      return;
    }

    loadingRef.current = true;
    if (!isRefresh) setLoading(true);
    setErro(false);

    try {
      console.log('🏠 [HOME] Carregando eventos...');
      const data = await getEventos(search);
      if (!isMounted.current) return;

      let validData = Array.isArray(data) ? data : [];

      // Validar estrutura dos eventos
      const beforeFilter = validData.length;
      validData = validData.filter(evento => {
        const isValid = evento &&
               typeof evento === 'object' &&
               evento.nome &&
               (evento.categoria || evento.categoria_id) &&
               (evento.local || evento.local_id);

        if (!isValid) {
          console.warn('⚠️ [HOME] Evento inválido filtrado:', {
            id: evento?.id,
            nome: evento?.nome,
            temCategoria: !!(evento?.categoria || evento?.categoria_id),
            temLocal: !!(evento?.local || evento?.local_id)
          });
        }
        return isValid;
      });

      console.log(`🏠 [HOME] Eventos válidos: ${validData.length}/${beforeFilter}`);

      validData = applyFilters(validData);
      console.log(`🏠 [HOME] Após filtros: ${validData.length} eventos`);

      setEventos(validData);
      setMapRegion(getMapRegionForEvents(validData));
    } catch (error) {
      console.error('🔴 [HOME] Erro ao carregar eventos:', error);
      if (isMounted.current) {
        setEventos([]);
        setErro(true);
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
      loadingRef.current = false;
      if (pendingReloadRef.current && isMounted.current) {
        pendingReloadRef.current = false;
        reloadRef.current?.();
      }
    }
  };
  // Guarda a versão mais recente de loadEventos (com busca/filtros atuais)
  reloadRef.current = () => loadEventos();

  const applyFilters = (data) => {
    if (!Array.isArray(data)) return [];

    let filtered = [...data];

    try {
      // Filtro de data
      if (filters.dateFilter !== 'todos') {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        filtered = filtered.filter(evento => {
          try {
            if (!evento || !evento.data) return false;
            const [y, m, d] = String(evento.data).split('T')[0].split('-').map(Number);
            const eventoDate = new Date(y, m - 1, d);

            if (filters.dateFilter === 'hoje') {
              return eventoDate.toDateString() === today.toDateString();
            } else if (filters.dateFilter === 'semana') {
              const weekFromNow = new Date(today);
              weekFromNow.setDate(today.getDate() + 7);
              return eventoDate >= today && eventoDate <= weekFromNow;
            } else if (filters.dateFilter === 'mes') {
              const monthFromNow = new Date(today);
              monthFromNow.setMonth(today.getMonth() + 1);
              return eventoDate >= today && eventoDate <= monthFromNow;
            }
            return true;
          } catch {
            return false;
          }
        });
      }

      // Filtro de preço
      if (filters.gratuito) {
        filtered = filtered.filter(evento => evento && (!evento.preco || Number(evento.preco) === 0));
      } else if (filters.maxPreco < 1000) {
        filtered = filtered.filter(evento => {
          if (!evento) return false;
          const preco = parseFloat(evento.preco || 0);
          return !isNaN(preco) && preco <= filters.maxPreco;
        });
      }

      // Filtro de categorias
      if (filters.categorias.length > 0) {
        filtered = filtered.filter(evento =>
          evento && evento.categoria && evento.categoria.nome && filters.categorias.includes(evento.categoria.nome)
        );
      }
    } catch (error) {
      console.error('🔴 [HOME] Erro ao aplicar filtros:', error);
      return data;
    }

    return filtered;
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.dateFilter !== 'todos') count++;
    if (filters.gratuito) count++;
    else if (filters.maxPreco < 1000) count++;
    if (filters.categorias.length > 0) count++;
    return count;
  };

  const clearFilters = () => {
    setFilters({
      dateFilter: 'todos',
      gratuito: false,
      maxPreco: 1000,
      categorias: []
    });
    setFilterVisible(false);
  };

  const toggleCategoriaFilter = (categoriaName) => {
    setFilters(prev => {
      const cats = prev.categorias.includes(categoriaName)
        ? prev.categorias.filter(c => c !== categoriaName)
        : [...prev.categorias, categoriaName];
      return { ...prev, categorias: cats };
    });
  };

  // Chips rápidos: seleciona uma única categoria (ou limpa em "Todos")
  const selectQuickCategoria = (categoriaName) => {
    setFilters(prev => {
      const jaSelecionada = prev.categorias.length === 1 && prev.categorias[0] === categoriaName;
      return { ...prev, categorias: !categoriaName || jaSelecionada ? [] : [categoriaName] };
    });
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadFavoritos();
    loadEventos({ isRefresh: true });
  };

  const getMapRegionForEvents = (items) => {
    try {
      const coords = (Array.isArray(items) ? items : [])
        .map(i => i?.local)
        .filter(l => l && l.latitude && l.longitude && !isNaN(Number(l.latitude)) && !isNaN(Number(l.longitude)))
        .map(l => ({ lat: Number(l.latitude), lng: Number(l.longitude) }));

      if (!coords.length) return DEFAULT_REGION;

      let minLat = coords[0].lat, maxLat = coords[0].lat, minLng = coords[0].lng, maxLng = coords[0].lng;
      coords.forEach(c => {
        if (c.lat < minLat) minLat = c.lat;
        if (c.lat > maxLat) maxLat = c.lat;
        if (c.lng < minLng) minLng = c.lng;
        if (c.lng > maxLng) maxLng = c.lng;
      });

      return {
        latitude: (minLat + maxLat) / 2,
        longitude: (minLng + maxLng) / 2,
        latitudeDelta: Math.max(0.01, (maxLat - minLat) * 1.6),
        longitudeDelta: Math.max(0.01, (maxLng - minLng) * 1.6),
      };
    } catch (err) {
      console.warn('Erro ao calcular região do mapa:', err);
      return DEFAULT_REGION;
    }
  };

  const openImageViewer = useCallback((images, index) => {
    setImageViewerImages(images);
    setImageViewerIndex(index);
    setImageViewerVisible(true);
  }, []);

  const handleToggleFavorito = useCallback(async (eventoId) => {
    // Atualização otimista: o coração muda na hora
    setFavoritos(prev => (prev.includes(eventoId) ? prev.filter(f => f !== eventoId) : [...prev, eventoId]));
    try {
      await toggleFavorito(eventoId);
    } catch (error) {
      console.error('Erro ao alternar favorito:', error);
    } finally {
      loadFavoritos();
    }
  }, []);

  const renderItem = ({ item }) => {
    if (!item || !item.id) return null;
    return (
      <EventCard
        item={item}
        width={cardWidth}
        isFavorito={favoritos.includes(item.id)}
        onToggleFavorito={handleToggleFavorito}
        onOpenImageViewer={openImageViewer}
        onPress={() => navigation.navigate('EventoDetail', { id: item.id })}
      />
    );
  };

  const categoriaSelecionada = filters.categorias.length === 1 ? filters.categorias[0] : null;
  const hasMapRegion = mapRegion && !isNaN(mapRegion.latitude) && !isNaN(mapRegion.longitude);
  const temFiltroOuBusca = getActiveFiltersCount() > 0 || !!search;

  // Cabeçalho da lista (rola junto com os eventos)
  const listHeader = (
    <View>
      <View style={styles.greetingRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Olá{primeiroNome ? `, ${primeiroNome}` : ''} 👋</Text>
          <Text style={styles.greetingSub}>Descubra eventos perto de você</Text>
        </View>
        <TouchableOpacity style={styles.addEventButton} onPress={() => navigation.navigate('EventoForm')}>
          <Ionicons name="add" size={26} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar eventos..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter button */}
        <TouchableOpacity style={styles.iconButton} onPress={() => setFilterVisible(true)}>
          <Ionicons name="options-outline" size={24} color={colors.text} />
          {getActiveFiltersCount() > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{getActiveFiltersCount()}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Hamburger menu button */}
        <TouchableOpacity style={styles.iconButton} onPress={() => setMenuVisible(true)}>
          <Ionicons name="menu" size={26} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Chips rápidos de categoria */}
      {categorias.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContent}
        >
          <TouchableOpacity
            style={[styles.quickChip, filters.categorias.length === 0 && styles.quickChipActive]}
            onPress={() => selectQuickCategoria(null)}
          >
            <Text style={[styles.quickChipText, filters.categorias.length === 0 && styles.quickChipTextActive]}>Todos</Text>
          </TouchableOpacity>
          {categorias.map(cat => {
            const ativo = categoriaSelecionada === cat.nome;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.quickChip, ativo && styles.quickChipActive]}
                onPress={() => selectQuickCategoria(cat.nome)}
              >
                <Ionicons name={cat.icone || 'pricetag-outline'} size={15} color={ativo ? '#fff' : colors.primary} />
                <Text style={[styles.quickChipText, ativo && styles.quickChipTextActive]}>{cat.nome}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Mini mapa */}
      <View style={styles.mapWrapper}>
        {hasMapRegion ? (
          <MapView
            style={styles.map}
            region={mapRegion}
            scrollEnabled={false}
            zoomEnabled={false}
            pitchEnabled={false}
            rotateEnabled={false}
          >
            {eventos.map(ev =>
              ev?.local && ev.local.latitude && ev.local.longitude &&
              !isNaN(Number(ev.local.latitude)) && !isNaN(Number(ev.local.longitude)) ? (
                <Marker
                  key={ev.id}
                  coordinate={{ latitude: Number(ev.local.latitude), longitude: Number(ev.local.longitude) }}
                  title={ev.nome || 'Evento'}
                  description={ev.local.nome || ''}
                  pinColor={colors.primary}
                  onCalloutPress={() => navigation.navigate('EventoDetail', { id: ev.id })}
                />
              ) : null
            )}
          </MapView>
        ) : (
          <View style={[styles.map, styles.mapFallback]}>
            <Ionicons name="map-outline" size={40} color={colors.textMuted} />
          </View>
        )}
        <TouchableOpacity style={styles.mapButton} onPress={() => navigation.navigate('Mapa')}>
          <Ionicons name="map" size={16} color={colors.primary} />
          <Text style={styles.mapButtonText}>Explorar pelo mapa</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Próximos eventos</Text>
        {!loading && (
          <Text style={styles.sectionCount}>{eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'}</Text>
        )}
      </View>
    </View>
  );

  const listEmpty = loading ? (
    <View>
      <SkeletonCard width={cardWidth} />
      <SkeletonCard width={cardWidth} />
    </View>
  ) : (
    <View style={styles.emptyBox}>
      <Ionicons name={erro ? 'cloud-offline-outline' : 'calendar-clear-outline'} size={56} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{erro ? 'Não foi possível carregar' : 'Nenhum evento encontrado'}</Text>
      <Text style={styles.emptyText}>
        {erro
          ? 'Verifique sua conexão e puxe a tela para baixo para tentar de novo.'
          : temFiltroOuBusca
            ? 'Tente mudar a busca ou limpar os filtros.'
            : 'Que tal criar o primeiro evento?'}
      </Text>
      {temFiltroOuBusca ? (
        <TouchableOpacity style={styles.emptyButton} onPress={() => { setSearch(''); clearFilters(); }}>
          <Text style={styles.emptyButtonText}>Limpar filtros</Text>
        </TouchableOpacity>
      ) : !erro ? (
        <TouchableOpacity style={styles.emptyButton} onPress={() => navigation.navigate('EventoForm')}>
          <Text style={styles.emptyButtonText}>Criar evento</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setMenuVisible(false)}>
          <View style={styles.menuBox}>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('EventoForm'); }}>
              <Text style={styles.menuText}>Criar Evento</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('EventosList'); }}>
              <Text style={styles.menuText}>Listagem de Eventos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Favoritos'); }}>
              <Ionicons name="heart" size={18} color="#FF3B30" style={{ marginRight: 8 }} />
              <Text style={styles.menuText}>Meus Favoritos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Locais'); }}>
              <Text style={styles.menuText}>Listagem de Locais</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Categorias'); }}>
              <Text style={styles.menuText}>Gerenciar Categorias</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Perfil'); }}>
              <Text style={styles.menuText}>Perfil</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Mapa'); }}>
              <Text style={styles.menuText}>Mapa</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); navigation.navigate('Inicio'); }}>
              <Text style={styles.menuText}>Início</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Filter Modal */}
      <Modal visible={filterVisible} transparent animationType="slide" onRequestClose={() => setFilterVisible(false)}>
        <View style={styles.filterModalOverlay}>
          <View style={styles.filterModalContent}>
            <View style={styles.filterModalHeader}>
              <Text style={styles.filterModalTitle}>Filtros</Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)}>
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.filterScrollView}>
              {/* Filtro de Data */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Data do Evento</Text>
                <View style={styles.filterButtonRow}>
                  <TouchableOpacity 
                    style={[styles.filterChip, filters.dateFilter === 'todos' && styles.filterChipActive]}
                    onPress={() => setFilters(prev => ({ ...prev, dateFilter: 'todos' }))}
                  >
                    <Text style={[styles.filterChipText, filters.dateFilter === 'todos' && styles.filterChipTextActive]}>Todos</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.filterChip, filters.dateFilter === 'hoje' && styles.filterChipActive]}
                    onPress={() => setFilters(prev => ({ ...prev, dateFilter: 'hoje' }))}
                  >
                    <Text style={[styles.filterChipText, filters.dateFilter === 'hoje' && styles.filterChipTextActive]}>Hoje</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.filterChip, filters.dateFilter === 'semana' && styles.filterChipActive]}
                    onPress={() => setFilters(prev => ({ ...prev, dateFilter: 'semana' }))}
                  >
                    <Text style={[styles.filterChipText, filters.dateFilter === 'semana' && styles.filterChipTextActive]}>Esta Semana</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.filterChip, filters.dateFilter === 'mes' && styles.filterChipActive]}
                    onPress={() => setFilters(prev => ({ ...prev, dateFilter: 'mes' }))}
                  >
                    <Text style={[styles.filterChipText, filters.dateFilter === 'mes' && styles.filterChipTextActive]}>Este Mês</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Filtro de Preço */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Preço</Text>
                <TouchableOpacity 
                  style={styles.filterCheckboxRow}
                  onPress={() => setFilters(prev => ({ ...prev, gratuito: !prev.gratuito }))}
                >
                  <Ionicons 
                    name={filters.gratuito ? 'checkbox' : 'square-outline'} 
                    size={24} 
                    color={filters.gratuito ? colors.primary : '#888'} 
                  />
                  <Text style={styles.filterCheckboxText}>Apenas eventos gratuitos</Text>
                </TouchableOpacity>
                {!filters.gratuito && (
                  <View style={styles.filterPriceRange}>
                    <Text style={styles.filterPriceLabel}>Até R$ {filters.maxPreco.toFixed(0)}</Text>
                    <TextInput
                      style={styles.filterPriceInput}
                      keyboardType="numeric"
                      value={String(filters.maxPreco)}
                      onChangeText={(text) => {
                        const value = parseInt(text || '0', 10);
                        setFilters(prev => ({ ...prev, maxPreco: Math.max(0, Math.min(10000, value)) }));
                      }}
                    />
                  </View>
                )}
              </View>

              {/* Filtro de Categorias */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>Categorias</Text>
                {categorias.map((cat) => (
                  <TouchableOpacity 
                    key={cat.id}
                    style={styles.filterCheckboxRow}
                    onPress={() => toggleCategoriaFilter(cat.nome)}
                  >
                    <Ionicons 
                      name={filters.categorias.includes(cat.nome) ? 'checkbox' : 'square-outline'} 
                      size={24} 
                      color={filters.categorias.includes(cat.nome) ? colors.primary : '#888'} 
                    />
                    <Ionicons name={cat.icone || 'pricetag'} size={20} color="#666" style={{ marginLeft: 8 }} />
                    <Text style={styles.filterCheckboxText}>{cat.nome}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={styles.filterModalFooter}>
              <TouchableOpacity style={styles.filterClearButton} onPress={clearFilters}>
                <Text style={styles.filterClearButtonText}>Limpar Filtros</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.filterApplyButton} onPress={() => setFilterVisible(false)}>
                <Text style={styles.filterApplyButtonText}>Aplicar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <FlatList
        data={loading ? [] : eventos}
        renderItem={renderItem}
        keyExtractor={(item, index) => String(item?.id ?? `evento-${index}`)}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />

      {/* Global Image Viewer Modal */}
      <Modal visible={imageViewerVisible} transparent={true} onRequestClose={() => setImageViewerVisible(false)}>
        <View style={styles.viewerContainer}>
          <TouchableOpacity style={styles.viewerClose} onPress={() => setImageViewerVisible(false)}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: imageViewerIndex * width, y: 0 }}
          >
            {imageViewerImages.map((uri, idx) => (
              <View key={idx} style={{ width, height: '100%', justifyContent: 'center', alignItems: 'center' }}>
                <Image 
                  source={{ uri, cache: 'force-cache' }} 
                  style={{ width: '100%', height: '80%' }} 
                  resizeMode="contain"
                  defaultSource={require('../../assets/logo.png')}
                  onError={(e) => {
                    console.warn('Erro ao carregar imagem no viewer:', uri, e.nativeEvent.error);
                  }}
                />
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: 16, paddingBottom: 32 },

  // Saudação
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  greeting: { fontSize: 24, fontWeight: '800', color: colors.text },
  greetingSub: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  addEventButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },

  // Busca + botões
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  searchBox: {
    flex: 1,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0 },
  iconButton: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadge: { position: 'absolute', top: -4, right: -4, backgroundColor: '#FF3B30', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center' },
  filterBadgeText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },

  // Chips de categoria
  chipsScroll: { marginHorizontal: -16, marginBottom: 14 },
  chipsContent: { paddingHorizontal: 16, gap: 8 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  quickChipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  quickChipTextActive: { color: '#fff' },

  // Mapa
  mapWrapper: { height: 150, borderRadius: radius.xl, overflow: 'hidden', marginBottom: 18, backgroundColor: colors.primaryLight },
  map: { flex: 1 },
  mapFallback: { backgroundColor: colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  mapButton: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    ...shadow,
  },
  mapButtonText: { color: colors.primary, fontWeight: '700' },

  // Seção
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  sectionCount: { fontSize: 13, color: colors.textMuted },

  // Lista vazia
  emptyBox: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 6 },
  emptyButton: { marginTop: 16, backgroundColor: colors.primary, paddingVertical: 12, paddingHorizontal: 22, borderRadius: radius.pill },
  emptyButtonText: { color: '#fff', fontWeight: '700' },

  // Menu
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)' },
  menuBox: { position: 'absolute', top: 60, right: 16, backgroundColor: colors.surface, borderRadius: 12, elevation: 6, paddingVertical: 6, minWidth: 180, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  menuItem: { paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  menuText: { fontSize: 16, color: colors.text },

  // Visualizador de imagens
  viewerContainer: { flex: 1, backgroundColor: '#000' },
  viewerClose: { position: 'absolute', top: 40, right: 20, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 20 },

  // Filter modal styles
  filterModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  filterModalContent: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: 20 },
  filterModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterModalTitle: { fontSize: 20, fontWeight: 'bold', color: colors.text },
  filterScrollView: { paddingHorizontal: 20 },
  filterSection: { marginTop: 20, marginBottom: 10 },
  filterSectionTitle: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 12 },
  filterButtonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { fontSize: 14, color: colors.text },
  filterChipTextActive: { color: '#fff', fontWeight: '600' },
  filterCheckboxRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  filterCheckboxText: { fontSize: 15, color: colors.text, marginLeft: 8 },
  filterPriceRange: { marginTop: 10, paddingLeft: 32 },
  filterPriceLabel: { fontSize: 14, color: '#666', marginBottom: 8 },
  filterPriceInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, fontSize: 16, backgroundColor: '#fff' },
  filterModalFooter: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.border },
  filterClearButton: { flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  filterClearButtonText: { fontSize: 16, fontWeight: '600', color: '#666' },
  filterApplyButton: { flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center' },
  filterApplyButtonText: { fontSize: 16, fontWeight: '600', color: '#fff' },
});

