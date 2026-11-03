import React from 'react';
import {
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  View,
} from 'react-native';
import {
  useI18n,
  SUPPORTED_LANGUAGES,
  type Language,
  type LanguageItem,
} from '@/i18n/I18nProvider';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export const LanguagePickerModal = ({ visible, onClose }: Props) => {
  const { lang, setLanguage, dir, t } = useI18n();
  const isRTL = dir === 'rtl';

  const handleSelect = async (code: Language) => {
    await setLanguage(code);
    onClose();
  };

  const renderItem = ({ item }: { item: LanguageItem }) => {
    const isActive = lang === item.code;
    return (
      <TouchableOpacity
        style={[
          styles.item,
          isActive && styles.activeItem,
          isRTL && styles.itemRTL,
        ]}
        activeOpacity={0.7}
        onPress={() => void handleSelect(item.code)}
      >
        <Text style={styles.flag}>{item.flag}</Text>
        <View style={[styles.nameCol, isRTL && styles.nameColRTL]}>
          <Text
            style={[
              styles.nativeName,
              isRTL && styles.rtlText,
              isActive && styles.activeText,
            ]}
          >
            {item.name}
          </Text>
          <Text style={[styles.englishName, isRTL && styles.rtlText]}>
            {item.englishName}
          </Text>
        </View>
        {isActive && <Text style={styles.check}>✓</Text>}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={styles.container}
          activeOpacity={1}
          onPress={() => {}}
        >
          <View style={[styles.header, isRTL && styles.headerRTL]}>
            <Text style={[styles.title, isRTL && styles.rtlText]}>
              {t('settings.language') || (isRTL ? 'اختر اللغة' : 'Select Language')}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={SUPPORTED_LANGUAGES}
            keyExtractor={(item) => item.code}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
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
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    maxHeight: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  headerRTL: {
    flexDirection: 'row-reverse',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    textAlign: 'left',
  },
  closeText: {
    fontSize: 18,
    color: '#94a3b8',
    fontWeight: '600',
    paddingHorizontal: 6,
  },
  rtlText: {
    textAlign: 'right',
  },
  listContent: {
    paddingBottom: 10,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginVertical: 3,
  },
  itemRTL: {
    flexDirection: 'row-reverse',
  },
  activeItem: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  flag: {
    fontSize: 26,
    marginRight: 14,
    marginLeft: 14,
  },
  nameCol: {
    flex: 1,
  },
  nameColRTL: {
    alignItems: 'flex-end',
  },
  nativeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  englishName: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  activeText: {
    color: '#16a34a',
    fontWeight: '700',
  },
  check: {
    fontSize: 18,
    color: '#16a34a',
    fontWeight: 'bold',
    marginLeft: 8,
    marginRight: 8,
  },
});

export default LanguagePickerModal;
