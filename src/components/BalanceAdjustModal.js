import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import {
  formatInputFromKurus,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from './MoneyText';

export default function BalanceAdjustModal({ visible, wallet, onClose }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { reconcileWalletBalance } = useFinance();

  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible && wallet) {
      setAmountInput(formatInputFromKurus(wallet.balance_kurus));
      setNote('');
      setSubmitting(false);
    }
  }, [visible, wallet]);

  const parsedKurus = useMemo(
    () => parseAmountToKurus(amountInput, { allowNegative: true }),
    [amountInput]
  );

  const deltaKurus = useMemo(() => {
    if (!wallet || parsedKurus === null) return null;
    return parsedKurus - wallet.balance_kurus;
  }, [wallet, parsedKurus]);

  if (!wallet) return null;

  const walletPalette = getWalletColors(theme, wallet.color_key);

  const handleSave = async () => {
    if (parsedKurus === null) {
      Alert.alert('Geçersiz Tutar', 'Lütfen geçerli bir bakiye tutarı giriniz.');
      return;
    }
    if (deltaKurus === 0) {
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      await reconcileWalletBalance({
        walletId: wallet.id,
        newBalanceKurus: parsedKurus,
        note,
      });
      onClose();
    } catch (error) {
      Alert.alert('Hata', error.message || 'Bakiye güncellenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.backdrop, { backgroundColor: c.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.card,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.walletTitleRow}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: walletPalette.soft },
                ]}
              >
                <MaterialCommunityIcons
                  name={wallet.icon}
                  size={20}
                  color={walletPalette.color}
                />
              </View>
              <View>
                <Text style={[styles.title, { color: c.textPrimary }]}>
                  Bakiye Düzeltme
                </Text>
                <Text style={[styles.walletName, { color: c.textSecondary }]}>
                  {wallet.name}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: c.surfaceElevated }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={18}
                color={c.textSecondary}
              />
            </Pressable>
          </View>

          <View
            style={[
              styles.currentBox,
              {
                backgroundColor: c.surfaceSoft,
                borderColor: c.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.currentLabel, { color: c.textSecondary }]}>
              Mevcut Kayıtlı Bakiye
            </Text>
            <MoneyText
              kurus={wallet.balance_kurus}
              weight="bold"
              forceShow
              style={[styles.currentValue, { color: c.textPrimary }]}
            />
          </View>

          <Text style={[styles.inputLabel, { color: c.textSecondary }]}>
            Güncel / Sayılan Bakiye
          </Text>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: c.surfaceElevated,
                borderColor: c.border,
              },
            ]}
          >
            <Text style={[styles.currencySign, { color: walletPalette.color }]}>
              ₺
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={(txt) =>
                setAmountInput(sanitizeMoneyInput(txt, { allowNegative: true }))
              }
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={c.textMuted}
              selectTextOnFocus
              style={[
                styles.amountInput,
                { color: c.textPrimary },
                TABULAR_STYLE,
              ]}
            />
            {amountInput ? (
              <Pressable
                onPress={() => setAmountInput('0')}
                hitSlop={8}
                style={[styles.zeroChip, { backgroundColor: c.surface }]}
              >
                <Text style={[styles.zeroChipText, { color: c.textSecondary }]}>
                  Sıfırla
                </Text>
              </Pressable>
            ) : null}
          </View>

          {deltaKurus !== null ? (
            <View
              style={[
                styles.deltaBanner,
                {
                  backgroundColor:
                    deltaKurus > 0
                      ? c.incomeSoft
                      : deltaKurus < 0
                      ? c.expenseSoft
                      : c.surfaceSoft,
                },
              ]}
            >
              <Text style={[styles.deltaLabel, { color: c.textSecondary }]}>
                Deftere İşlenecek Fark
              </Text>
              <MoneyText
                kurus={deltaKurus}
                weight="bold"
                forceShow
                showSign={deltaKurus !== 0}
                style={[
                  styles.deltaValue,
                  {
                    color:
                      deltaKurus > 0
                        ? c.income
                        : deltaKurus < 0
                        ? c.expense
                        : c.textSecondary,
                  },
                ]}
              />
            </View>
          ) : null}

          <Text style={[styles.inputLabel, { color: c.textSecondary }]}>
            Açıklama (İsteğe bağlı)
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Örn. Açılış bakiyesi / Cüzdan sayımı"
            placeholderTextColor={c.textMuted}
            style={[
              styles.noteInput,
              {
                backgroundColor: c.surfaceElevated,
                borderColor: c.border,
                color: c.textPrimary,
              },
            ]}
          />

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[
                styles.actionBtn,
                { backgroundColor: c.surfaceElevated },
              ]}
            >
              <Text style={[styles.cancelText, { color: c.textSecondary }]}>
                İptal
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={submitting || parsedKurus === null}
              style={[
                styles.actionBtn,
                styles.saveBtn,
                {
                  backgroundColor:
                    parsedKurus === null ? c.border : walletPalette.color,
                  opacity: submitting ? 0.65 : 1,
                },
              ]}
            >
              <Text style={[styles.saveText, { color: c.textOnAccent }]}>
                {submitting ? 'Kaydediliyor...' : 'Bakiyeyi Güncelle'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  walletTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 17,
  },
  walletName: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.lg,
  },
  currentLabel: {
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  currentValue: {
    fontSize: 16,
  },
  inputLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    height: 54,
    marginBottom: SPACING.md,
  },
  currencySign: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 22,
    paddingVertical: 0,
  },
  zeroChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
  },
  zeroChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  deltaBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    marginBottom: SPACING.md,
  },
  deltaLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  deltaValue: {
    fontSize: 14,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    height: 44,
    fontFamily: FONTS.regular,
    fontSize: 14,
    marginBottom: SPACING.xl,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  actionBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.4,
  },
  cancelText: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  saveText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
});
