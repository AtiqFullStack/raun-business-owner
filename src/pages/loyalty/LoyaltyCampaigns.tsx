import React, { useState } from 'react';
import { Megaphone, Plus } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Button,
  Card,
  Empty,
  HeaderButton,
  LoyaltyPage,
  PageState,
  Row,
  Segments,
  StatusPill,
} from '../../components/loyalty/ui';
import { useLoyaltyData } from '../../hooks/useLoyaltyData';
import {
  fetchCampaigns,
  type CampaignItem,
} from '../../services/loyaltyManageService';
import { day } from '../../utils/loyalty';
import type { LoyaltyStackParamList } from '../../routes/TabNavigation';
import { useT, type TranslationKey } from '../../i18n';

type Props = NativeStackScreenProps<LoyaltyStackParamList, 'LoyaltyCampaigns'>;

export default function LoyaltyCampaigns({ navigation }: Props) {
  const { t, language } = useT();
  const [tab, setTab] = useState<'current' | 'archived'>('current');
  const archived = tab === 'archived';
  const q = useLoyaltyData(() => fetchCampaigns(archived), tab);
  const create = () => navigation.navigate('LoyaltyCampaignForm');
  const gives = (c: CampaignItem) =>
    [
      c.multiplier > 1 && `${c.multiplier}×`,
      c.bonusPoints && t('loyalty.deltaPts', { n: `+${c.bonusPoints}` }),
      c.bonusStamps && t('loyalty.deltaStamps', { n: `+${c.bonusStamps}` }),
      c.rewardName,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <LoyaltyPage
      title={t('web.path.campaigns')}
      onBack={navigation.goBack}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      right={
        <HeaderButton
          label={t('web.path.newCampaign')}
          icon={Plus}
          onPress={create}
        />
      }
      top={
        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'current', label: t('lm.current') },
            { value: 'archived', label: t('lm.archived') },
          ]}
        />
      }
    >
      {!q.data ? (
        <PageState error={q.error} onRetry={q.refresh} />
      ) : q.data.items.length === 0 ? (
        <Empty
          icon={Megaphone}
          title={t(archived ? 'lm.camp.noArchived' : 'lm.camp.none')}
          text={archived ? undefined : t('lm.camp.noneText')}
          action={
            archived ? undefined : (
              <Button label={t('lm.camp.create')} onPress={create} />
            )
          }
        />
      ) : (
        q.data.items.map(c => (
          <Card key={c.id}>
            <Row
              first
              title={c.name}
              text={[
                t(`lm.camp.type.${c.type}` as TranslationKey),
                c.programName ?? t('lm.allPrograms'),
                gives(c),
              ]
                .filter(Boolean)
                .join(' · ')}
              meta={[
                `${day(c.startsAt, language)} – ${
                  c.endsAt ? day(c.endsAt, language) : t('lm.camp.noEnd')
                }`,
                c.startHour !== null && `${c.startHour}:00–${c.endHour}:00`,
                t('lm.camp.uses', { n: c.uses }),
              ]
                .filter(Boolean)
                .join(' · ')}
              right={<StatusPill status={c.phase} />}
              onPress={() =>
                navigation.navigate('LoyaltyCampaignForm', {
                  campaignId: c.id,
                })
              }
            />
          </Card>
        ))
      )}
    </LoyaltyPage>
  );
}
