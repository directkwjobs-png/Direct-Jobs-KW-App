import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/src/lib/supabase';
import { useI18n, useT } from '@/i18n/I18nProvider';

const BG = '#F7F7F7';
const CARD = '#ffffff';
const TEXT = '#27292B';
const SUB = '#6b7280';
const ORANGE = '#FF9C27';

type PayRow = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  application_id: string | null;
  metadata?: { ad_type?: string; ad_id?: string } | null;
};

export default function PaymentResult() {
  const router = useRouter();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { paymentId, status } = useLocalSearchParams<{ paymentId?: string; status?: string }>();

  const [loading, setLoading] = useState(true);
  const [pay, setPay] = useState<PayRow | null>(null);

  const align = isRTL ? 'right' : 'left';

  const statusKey = useMemo(() => {
    const s = (status || '').toLowerCase();
    if (s === 'paid') return 'paid';
    if (s === 'canceled') return 'canceled';
    return 'failed';
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!paymentId) return;
        const { data, error } = await supabase
          .from('app_payments')
          .select('id, status, amount, currency, application_id, metadata')
          .eq('id', paymentId)
          .single();
        if (error) throw error;
        if (!cancelled) setPay(data as any);
      } catch (e) {
        console.log('[payment-result] fetch error:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [paymentId]);

  useEffect(() => {
    if (!loading && statusKey === 'paid') {
      const timer = setTimeout(() => {
        router.replace('/' as any);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [loading, statusKey, router]);

  const title =
    statusKey === 'paid'
      ? t('payment.result.titleSuccess')
      : statusKey === 'canceled'
      ? t('payment.result.titleCanceled')
      : t('payment.result.titleFailed');

  const body =
    statusKey === 'paid'
      ? t('payment.result.bodySuccess')
      : statusKey === 'canceled'
      ? t('payment.result.bodyCanceled')
      : t('payment.result.bodyFailed');

  return (
    <View style={styles.container}>

      <View style={styles.card}>
        <Text style={[styles.title, { textAlign: align }]}>{title}</Text>
        <Text style={[styles.sub, { textAlign: align }]}>{body}</Text>

        {loading ? (
          <View style={{ marginTop: 14, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={ORANGE} />
          </View>
        ) : pay ? (
          <View style={styles.info}>
            <Text style={[styles.infoText, { textAlign: align }]}>
              {t('payment.amount.label')} {pay.amount?.toFixed(3)} {pay.currency}
            </Text>
          </View>
        ) : null}

        {statusKey !== 'paid' && (
          <TouchableOpacity
            style={styles.btn}
            onPress={() => {
              if (pay?.application_id) {
                router.replace({ pathname: '/jobs/payment' as any, params: { applicationId: pay.application_id } } as any);
              } else if (String(pay?.metadata?.ad_type || "").toLowerCase() === "service" && pay?.metadata?.ad_id) {
                router.replace({ pathname: '/services/payment' as any, params: { serviceId: pay.metadata.ad_id } } as any);
              } else {
                router.replace('/profile' as any);
              }
            }}
          >
            <Text style={styles.btnText}>{t('payment.result.retry')}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[styles.btn, { backgroundColor: '#1f2937' }]} onPress={() => router.replace('/' as any)}>
          <Text style={styles.btnText}>{t('payment.result.backHome')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG, padding: 16, justifyContent: 'center' },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: { color: TEXT, fontSize: 22, fontFamily: 'Cairo-Black' },
  sub: { color: SUB, fontSize: 14, marginTop: 10, lineHeight: 20, fontFamily: 'Cairo-Regular' },
  info: { marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb' },
  infoText: { color: TEXT, fontSize: 14, fontFamily: 'Cairo-Bold' },
  btn: { marginTop: 12, backgroundColor: '#27292B', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontFamily: 'Cairo-Bold' },
});

