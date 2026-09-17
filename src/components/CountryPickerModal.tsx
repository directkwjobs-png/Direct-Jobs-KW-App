import React from 'react';
import { Text, Modal, TouchableOpacity, StyleSheet, FlatList } from 'react-native';
import { useMarket, Market } from '../../contexts/MarketContext';
import { useI18n } from '../../i18n/I18nProvider';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export const CountryPickerModal = ({ visible, onClose }: Props) => {
  const { countries, activeCountry, setCountry } = useMarket();
  const { dir } = useI18n();
  const isRTL = dir === 'rtl';

  const handleSelect = (code: string) => {
    setCountry(code);
    onClose();
  };

  const renderItem = ({ item }: { item: Market }) => {
    const isActive = activeCountry?.market_code === item.market_code;
    return (
      <TouchableOpacity
        style={[styles.item, isActive && styles.activeItem, isRTL && styles.itemRTL]}
        onPress={() => handleSelect(item.market_code)}
      >
        <Text style={styles.flag}>{item.flag_emoji}</Text>
        <Text style={[styles.name, isRTL && styles.rtlText]}>
          {isRTL ? item.name_ar : item.name_en}
        </Text>
        {isActive && <Text style={styles.check}>✓</Text>}
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity style={styles.container} activeOpacity={1} onPress={() => {}}>
          <Text style={[styles.title, isRTL && styles.rtlText]}>
            {isRTL ? 'اختر الدولة' : 'Select Country'}
          </Text>
          <FlatList
            data={countries}
            keyExtractor={(item) => item.market_code}
            renderItem={renderItem}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'left',
  },
  rtlText: {
    textAlign: 'right',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  itemRTL: {
    flexDirection: 'row-reverse',
  },
  activeItem: {
    backgroundColor: '#f9f9f9',
  },
  flag: {
    fontSize: 24,
    marginRight: 15,
    marginLeft: 15,
  },
  name: {
    flex: 1,
    fontSize: 16,
    textAlign: 'left',
  },
  check: {
    fontSize: 18,
    color: '#007AFF',
    marginRight: 10,
    marginLeft: 10,
  },
});
