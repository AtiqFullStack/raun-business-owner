import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ImagePickerResponse } from 'react-native-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import CommonHeader from '../components/CommonHeader';
import ImagePickerModal from '../components/PickImage';
import InputText from '../components/InputText';
import KeyboardWrapper from '../components/KeyboardWrapper';
import Select from '../components/Select';
import type { MapCoordinates } from '../components/Map';
import OwnerAddressFields from '../components/OwnerAddressFields';
import CameraSvg from '../assets/svg/Code/CameraSvg';
import { navigate } from '../navigation/navigationRef';
import { colors } from '../styles/theme';
import { scale, vh } from '../utils/responsive';
import type { RootStackParamList } from '../navigation';
import { useAuth } from '../store/useAuth';
import { useToast } from '../store/useToast';
import { useT, type TranslationKey } from '../i18n';
import {
  isApiSuccess,
  useBusinessOwnerService,
  type BusinessOwner,
  type BusinessHourPayload,
  type BusinessTypeOption,
  type UploadFile,
} from '../services/businessOwnerService';

type Step = 1 | 2 | 3 | 4;
type Props = NativeStackScreenProps<RootStackParamList, 'BusinessInfoOwner'>;
type PickerTarget =
  | 'businessPhoto'
  | 'tradeLicense'
  | 'fssaiCertificate'
  | 'idProof'
  | null;

type BusinessForm = {
  businessPhoto: UploadFile | null;
  businessName: string;
  businessTypeId: string;
  subTypeIds: string[];
};

type LocationForm = {
  address: string;
  area: string;
  city: string;
  pinCode: string;
  coordinates: MapCoordinates | null;
};

type DayHours = {
  enabled: boolean;
  openTime: string;
  closeTime: string;
};

type DocumentForm = {
  tradeLicense: UploadFile | null;
  fssaiCertificate: UploadFile | null;
  idProof: UploadFile | null;
};

type BusinessFormErrors = Partial<Record<keyof BusinessForm, string>>;
type LocationFormErrors = Partial<Record<keyof LocationForm, string>>;
type HoursFormErrors = Partial<
  Record<string, Partial<Record<'openTime' | 'closeTime', string>>>
>;
type DocumentFormErrors = Partial<Record<keyof DocumentForm, string>>;

const buildOwnerUser = (owner: BusinessOwner) => ({
  id: owner._id,
  userAuthId: owner.userAuthId || undefined,
  name: owner.email,
  email: owner.email,
  role: owner.role,
  profileDetails: {
    firstName: '',
    lastName: '',
    phoneNumber: owner.phoneNumber || '',
    email: owner.email,
    role: owner.role,
  },
});

const STEP_META: Record<
  Step,
  { titleKey: TranslationKey; subtitleKey: TranslationKey }
> = {
  1: {
    titleKey: 'onb.step1Title',
    subtitleKey: 'onb.step1Sub',
  },
  2: {
    titleKey: 'onb.step2Title',
    subtitleKey: 'onb.step2Sub',
  },
  3: {
    titleKey: 'onb.step3Title',
    subtitleKey: 'onb.step3Sub',
  },
  4: {
    titleKey: 'onb.step4Title',
    subtitleKey: 'onb.step4Sub',
  },
};

type Translator = (
  key: TranslationKey,
  params?: Record<string, string | number>,
) => string;

const DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

const TIME_OPTIONS = Array.from(
  { length: 48 },
  (_, i) =>
    `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);

const DEFAULT_HOURS: Record<string, DayHours> = {
  MONDAY: { enabled: true, openTime: '09:00', closeTime: '22:00' },
  TUESDAY: { enabled: true, openTime: '09:00', closeTime: '22:00' },
  WEDNESDAY: { enabled: true, openTime: '09:00', closeTime: '22:00' },
  THURSDAY: { enabled: true, openTime: '09:00', closeTime: '22:00' },
  FRIDAY: { enabled: true, openTime: '09:00', closeTime: '23:00' },
  SATURDAY: { enabled: true, openTime: '10:00', closeTime: '23:00' },
  SUNDAY: { enabled: false, openTime: '', closeTime: '' },
};

const isBlank = (value: string) => value.trim() === '';

/** Label for a business type's sub types, e.g. "Cuisine" for Restaurant. */
const subTypeLabelFor = (
  type: BusinessTypeOption | undefined,
  language: string,
  t: Translator,
) =>
  (language === 'ms' ? type?.subTypeLabelMs?.trim() : '') ||
  type?.subTypeLabel?.trim() ||
  t('onb.subTypes');

const validateBusinessDetails = (
  form: BusinessForm,
  selectedType: BusinessTypeOption | undefined,
  subTypeLabel: string,
  t: Translator,
) => {
  const errors: BusinessFormErrors = {};

  if (!form.businessPhoto) {
    errors.businessPhoto = t('onb.errPhoto');
  }
  if (isBlank(form.businessName)) {
    errors.businessName = t('onb.errName');
  }
  if (isBlank(form.businessTypeId) || !selectedType) {
    errors.businessTypeId = t('onb.errBizType');
  } else if (selectedType.subTypes.length > 0 && form.subTypeIds.length === 0) {
    errors.subTypeIds = t('onb.errSubType', { label: subTypeLabel.toLowerCase() });
  }

  return errors;
};

const validateLocationDetails = (form: LocationForm, t: Translator) => {
  const errors: LocationFormErrors = {};

  if (isBlank(form.address)) {
    errors.address = t('onb.errAddress');
  }
  if (isBlank(form.area)) {
    errors.area = t('onb.errArea');
  }
  if (isBlank(form.city)) {
    errors.city = t('onb.errCity');
  }
  if (!form.coordinates) {
    errors.coordinates = t('onb.errCoords');
  }

  return errors;
};

const validateBusinessHours = (
  businessHours: Record<string, DayHours>,
  t: Translator,
) => {
  const errors: HoursFormErrors = {};
  const hasOpenDay = DAYS.some(day => businessHours[day].enabled);

  DAYS.forEach(day => {
    const dayHours = businessHours[day];

    if (!dayHours.enabled) return;

    const dayErrors: Partial<Record<'openTime' | 'closeTime', string>> = {};

    if (isBlank(dayHours.openTime)) {
      dayErrors.openTime = t('onb.errOpenTime');
    }
    if (isBlank(dayHours.closeTime)) {
      dayErrors.closeTime = t('onb.errCloseTime');
    }

    if (
      dayHours.openTime &&
      dayHours.closeTime &&
      dayHours.closeTime <= dayHours.openTime
    ) {
      dayErrors.closeTime = t('onb.errCloseAfterOpen');
    }

    if (Object.keys(dayErrors).length > 0) {
      errors[day] = dayErrors;
    }
  });

  return {
    errors,
    message: hasOpenDay ? '' : t('onb.errMinOneDay'),
  };
};

const validateDocuments = (form: DocumentForm, t: Translator) => {
  const errors: DocumentFormErrors = {};

  if (!form.tradeLicense) {
    errors.tradeLicense = t('onb.errTradeLicense');
  }
  if (!form.fssaiCertificate) {
    errors.fssaiCertificate = t('onb.errFssai');
  }
  if (!form.idProof) {
    errors.idProof = t('onb.errIdProof');
  }

  return errors;
};

const hasErrors = (errors: object) => Object.keys(errors).length > 0;

export default function BusinessInfoOwner({ route }: Props) {
  const { t, language } = useT();
  const [currentStep, setCurrentStep] = useState<Step>(
    route.params?.initialStep || 1,
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const login = useAuth(state => state.login);
  const showToast = useToast(state => state.showToast);
  const {
    authenticateOwner,
    getBusinessTypes,
    updateBusinessHours,
    updateBusinessDocuments,
    loading,
    clearError,
  } = useBusinessOwnerService();

  const [businessForm, setBusinessForm] = useState<BusinessForm>({
    businessPhoto: null,
    businessName: '',
    businessTypeId: '',
    subTypeIds: [],
  });
  const [businessErrors, setBusinessErrors] = useState<BusinessFormErrors>({});
  const [businessTypes, setBusinessTypes] = useState<BusinessTypeOption[]>([]);
  const selectedBusinessType = businessTypes.find(
    type => type._id === businessForm.businessTypeId,
  );
  const subTypeLabel = subTypeLabelFor(selectedBusinessType, language, t);

  useEffect(() => {
    const loadBusinessTypes = async () => {
      try {
        const response = await getBusinessTypes();

        if (!isApiSuccess(response.success) || !Array.isArray(response.data)) {
          showToast(
            response.message || t('onb.errLoadTypes'),
            'error',
          );
          return;
        }

        setBusinessTypes(
          response.data.map(type => ({
            ...type,
            subTypes: Array.isArray(type.subTypes) ? type.subTypes : [],
          })),
        );
      } catch (err) {
        const message =
          err && typeof err === 'object' && 'message' in err
            ? String(err.message)
            : t('onb.errLoadTypes');
        showToast(message, 'error');
      }
    };

    loadBusinessTypes();
  }, [getBusinessTypes, showToast, t]);

  const [locationForm, setLocationForm] = useState<LocationForm>({
    address: '',
    area: '',
    city: '',
    pinCode: '',
    coordinates: null,
  });
  const [locationErrors, setLocationErrors] = useState<LocationFormErrors>({});

  const [hours, setHours] = useState<Record<string, DayHours>>(DEFAULT_HOURS);
  const [hoursErrors, setHoursErrors] = useState<HoursFormErrors>({});
  const [hoursMessage, setHoursMessage] = useState('');
  const [timePicker, setTimePicker] = useState<{
    visible: boolean;
    day: string;
    field: 'openTime' | 'closeTime';
  }>({ visible: false, day: '', field: 'openTime' });

  const [documents, setDocuments] = useState<DocumentForm>({
    tradeLicense: null,
    fssaiCertificate: null,
    idProof: null,
  });
  const [documentErrors, setDocumentErrors] = useState<DocumentFormErrors>({});

  const openPicker = (target: PickerTarget) => {
    setPickerTarget(target);
    setPickerVisible(true);
  };

  const handlePickerResult = (response: ImagePickerResponse) => {
    const asset = response.assets?.[0];
    const uri = asset?.uri;
    if (!uri || !pickerTarget) return;

    const selectedFile: UploadFile = {
      uri,
      name: asset.fileName,
      type: asset.type,
    };

    if (pickerTarget === 'businessPhoto') {
      setBusinessForm(prev => ({ ...prev, businessPhoto: selectedFile }));
      setBusinessErrors(prev => ({ ...prev, businessPhoto: undefined }));
    } else {
      setDocuments(prev => ({ ...prev, [pickerTarget]: selectedFile }));
      setDocumentErrors(prev => ({ ...prev, [pickerTarget]: undefined }));
    }
  };

  const updateBusinessField = (
    field: 'businessName' | 'businessTypeId',
    value: string,
  ) => {
    setBusinessForm(prev => ({
      ...prev,
      [field]: value,
      // Sub types belong to one business type, so changing the type clears them.
      ...(field === 'businessTypeId' && value !== prev.businessTypeId
        ? { subTypeIds: [] }
        : {}),
    }));
    setBusinessErrors(prev => ({
      ...prev,
      [field]: undefined,
      ...(field === 'businessTypeId' ? { subTypeIds: undefined } : {}),
    }));
  };

  const toggleSubType = (subTypeId: string) => {
    setBusinessForm(prev => ({
      ...prev,
      subTypeIds: prev.subTypeIds.includes(subTypeId)
        ? prev.subTypeIds.filter(id => id !== subTypeId)
        : [...prev.subTypeIds, subTypeId],
    }));
    setBusinessErrors(prev => ({ ...prev, subTypeIds: undefined }));
  };

  const updateLocationField = (
    field: Exclude<keyof LocationForm, 'coordinates'>,
    value: string,
  ) => {
    setLocationForm(prev => ({ ...prev, [field]: value }));
    setLocationErrors(prev => ({ ...prev, [field]: undefined }));
  };

  const updateLocationCoordinates = (coordinates: MapCoordinates | null) => {
    setLocationForm(prev => ({ ...prev, coordinates }));
    setLocationErrors(prev => ({ ...prev, coordinates: undefined }));
  };

  const buildBusinessHoursPayload = (): BusinessHourPayload[] =>
    DAYS.map(day => {
      const dayHours = hours[day];
      const isClosed = !dayHours.enabled;

      return {
        day,
        isClosed,
        openTime: isClosed ? '' : dayHours.openTime,
        closeTime: isClosed ? '' : dayHours.closeTime,
      };
    });

  const handleBusinessAuthSubmit = async () => {
    const authDraft = route.params?.authDraft;
    const businessValidationErrors = validateBusinessDetails(
      businessForm,
      selectedBusinessType,
      subTypeLabel,
      t,
    );
    const locationValidationErrors = validateLocationDetails(locationForm, t);

    setBusinessErrors(businessValidationErrors);
    setLocationErrors(locationValidationErrors);

    if (
      hasErrors(businessValidationErrors) ||
      hasErrors(locationValidationErrors)
    ) {
      showToast(t('onb.errCompleteBizLoc'), 'error');
      return;
    }

    if (!authDraft?.email || !authDraft.password) {
      showToast(t('onb.errRelogin'), 'error');
      navigate('login');
      return;
    }

    if (
      !businessForm.businessName ||
      !selectedBusinessType ||
      !businessForm.businessPhoto ||
      !locationForm.address ||
      !locationForm.area ||
      !locationForm.city ||
      !locationForm.coordinates
    ) {
      showToast(t('onb.errCompleteBizLoc'), 'error');
      return;
    }

    try {
      clearError();
      const response = await authenticateOwner({
        email: authDraft.email,
        password: authDraft.password,
        phoneNumber: authDraft.phoneNumber,
        type: authDraft.type,
        businessPhoto: businessForm.businessPhoto,
        businessName: businessForm.businessName,
        businessTypeId: selectedBusinessType._id,
        businessType: selectedBusinessType.name,
        subTypeIds: businessForm.subTypeIds,
        // Names too, for servers that predate sub types.
        cuisineType: selectedBusinessType.subTypes
          .filter(subType => businessForm.subTypeIds.includes(subType._id))
          .map(subType => subType.name)
          .join(', '),
        address: locationForm.address,
        area: locationForm.area,
        city: locationForm.city,
        pinCode: locationForm.pinCode,
        location: {
          type: 'Point',
          coordinates: [
            locationForm.coordinates.longitude,
            locationForm.coordinates.latitude,
          ],
        },
      });

      if (
        isApiSuccess(response.success) &&
        response.data?.token &&
        response.data.owner
      ) {
        login(buildOwnerUser(response.data.owner), response.data.token, {
          ownerType: response.data.owner.type ?? null,
          isProfileCompleted: response.data.owner.isProfileCompleted ?? null,
        });
        setCurrentStep(3);
        return;
      }

      showToast(
        response.message || t('onb.errSaveBiz'),
        'error',
      );
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String(err.message)
          : t('onb.errSaveBiz');
      showToast(message, 'error');
    }
  };

  const handleHoursSubmit = async () => {
    const validation = validateBusinessHours(hours, t);

    setHoursErrors(validation.errors);
    setHoursMessage(validation.message);

    if (hasErrors(validation.errors) || validation.message) {
      showToast(
        validation.message || t('onb.errCompleteHours'),
        'error',
      );
      return;
    }

    try {
      clearError();
      const response = await updateBusinessHours(buildBusinessHoursPayload());

      if (!isApiSuccess(response.success)) {
        showToast(
          response.message || t('onb.errSaveHours'),
          'error',
        );
        return;
      }

      setCurrentStep(4);
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String(err.message)
          : t('onb.errSaveHours');
      showToast(message, 'error');
    }
  };

  const handleDocumentsSubmit = async () => {
    const validationErrors = validateDocuments(documents, t);

    setDocumentErrors(validationErrors);

    if (hasErrors(validationErrors)) {
      showToast(t('onb.errUploadAllDocs'), 'error');
      return;
    }

    try {
      clearError();
      const response = await updateBusinessDocuments(documents);

      if (!isApiSuccess(response.success)) {
        showToast(response.message || t('onb.errUploadDocs'), 'error');
        return;
      }

      navigate('ProfileUnderReview');
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String(err.message)
          : t('onb.errUploadDocs');
      showToast(message, 'error');
    }
  };

  const handleContinue = () => {
    if (currentStep === 1) {
      const validationErrors = validateBusinessDetails(
      businessForm,
      selectedBusinessType,
      subTypeLabel,
      t,
    );
      setBusinessErrors(validationErrors);

      if (hasErrors(validationErrors)) {
        showToast(t('onb.errCompleteDetails'), 'error');
        return;
      }

      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      handleBusinessAuthSubmit();
      return;
    }

    if (currentStep === 3) {
      handleHoursSubmit();
      return;
    }

    handleDocumentsSubmit();
  };

  const toggleDay = (day: string) => {
    setHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        enabled: !prev[day].enabled,
        openTime: prev[day].openTime || '09:00',
        closeTime: prev[day].closeTime || '18:00',
      },
    }));
    setHoursErrors(prev => ({ ...prev, [day]: undefined }));
    setHoursMessage('');
  };

  const setTime = (time: string) => {
    setHours(prev => ({
      ...prev,
      [timePicker.day]: {
        ...prev[timePicker.day],
        [timePicker.field]: time,
      },
    }));
    setHoursErrors(prev => ({
      ...prev,
      [timePicker.day]: {
        ...prev[timePicker.day],
        [timePicker.field]: undefined,
      },
    }));
    setHoursMessage('');
    setTimePicker({ visible: false, day: '', field: 'openTime' });
  };

  return (
    <View style={styles.container}>
      <CommonHeader
        useSafeAreaTop
        children={
          <View style={styles.headerContent}>
            <Text style={styles.heading}>{t(STEP_META[currentStep].titleKey)}</Text>
            <Text style={styles.subHeading}>
              {t(STEP_META[currentStep].subtitleKey)}
            </Text>
            <OwnerStepper currentStep={currentStep} />
          </View>
        }
      />

      <ImagePickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onChange={handlePickerResult}
      />

      <KeyboardWrapper
        scroll
        keyboardVerticalOffset={60}
        scrollResetKey={currentStep}
      >
        <View style={styles.content}>
          {currentStep === 1 && (
            <BusinessDetailsStep
              form={businessForm}
              errors={businessErrors}
              businessTypes={businessTypes}
              selectedType={selectedBusinessType}
              subTypeLabel={subTypeLabel}
              onFormChange={updateBusinessField}
              onToggleSubType={toggleSubType}
              onPickPhoto={() => openPicker('businessPhoto')}
            />
          )}

          {currentStep === 2 && (
            <LocationDetailsStep
              form={locationForm}
              errors={locationErrors}
              onFormChange={updateLocationField}
              onCoordinatesChange={updateLocationCoordinates}
            />
          )}

          {currentStep === 3 && (
            <BusinessHoursStep
              hours={hours}
              errors={hoursErrors}
              screenError={hoursMessage}
              onToggleDay={toggleDay}
              onOpenTimePicker={(day, field) =>
                setTimePicker({ visible: true, day, field })
              }
            />
          )}

          {currentStep === 4 && (
            <DocumentsStep
              documents={documents}
              errors={documentErrors}
              onPickDocument={openPicker}
            />
          )}

          {(() => {
            const firstError =
              currentStep === 1
                ? Object.values(businessErrors).find(Boolean)
                : currentStep === 2
                ? Object.values(locationErrors).find(Boolean)
                : currentStep === 3
                ? hoursMessage ||
                  Object.entries(hoursErrors)
                    .map(
                      ([day, fields]) =>
                        `${day}: ${
                          fields?.openTime || fields?.closeTime || ''
                        }`,
                    )
                    .find(Boolean)
                : Object.values(documentErrors).find(Boolean);
            return firstError ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>
                {firstError}
              </Text>
            ) : null;
          })()}
          <Button
            title={currentStep === 4 ? t('onb.submitReview') : t('common.continue')}
            onPress={handleContinue}
            loading={loading}
            fullWidth
            style={styles.continueButton}
            textStyle={styles.continueButtonText}
          />
        </View>
      </KeyboardWrapper>

      {timePicker.visible && (
        <View style={styles.timeSheet}>
          <Text style={styles.timeSheetTitle}>
            {timePicker.field === 'openTime'
              ? t('onb.selectOpenTime')
              : t('onb.selectCloseTime')}
          </Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {TIME_OPTIONS.map(time => (
              <TouchableOpacity
                key={time}
                activeOpacity={0.75}
                style={styles.timeOption}
                onPress={() => setTime(time)}
              >
                <Text style={styles.timeOptionText}>{time}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.cancelTimeButton}
            onPress={() =>
              setTimePicker({ visible: false, day: '', field: 'openTime' })
            }
          >
            <Text style={styles.cancelTimeText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const TOTAL_STEPS = 4;

function OwnerStepper({ currentStep }: { currentStep: Step }) {
  const { t } = useT();
  return (
    <View
      style={styles.stepper}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: TOTAL_STEPS, now: currentStep }}
    >
      <View style={styles.stepperBars}>
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <View
            key={index}
            style={[
              styles.stepperTrack,
              index < currentStep && styles.stepperTrackDone,
            ]}
          />
        ))}
      </View>
      <Text style={styles.stepperText}>
        {t('onb.stepOf', { current: currentStep, total: TOTAL_STEPS })}
      </Text>
    </View>
  );
}

function UploadBox({
  label,
  uri,
  onPress,
  large = false,
  error,
}: {
  label: string;
  uri?: string | null;
  onPress: () => void;
  large?: boolean;
  error?: string;
}) {
  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.uploadBox,
          large && styles.photoUploadBox,
          error ? styles.uploadBoxError : null,
          error ? styles.uploadBoxErrorSpacing : null,
        ]}
        onPress={onPress}
      >
        {uri ? (
          <Image source={{ uri }} style={styles.uploadPreview} />
        ) : (
          <View style={styles.uploadPlaceholder}>
            <View style={styles.uploadIconCircle}>
              <CameraSvg width={15} height={13} color={colors.textLight} />
            </View>
            <Text style={styles.uploadLabel}>{label}</Text>
          </View>
        )}
      </TouchableOpacity>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

function BusinessDetailsStep({
  form,
  errors,
  businessTypes,
  selectedType,
  subTypeLabel,
  onFormChange,
  onToggleSubType,
  onPickPhoto,
}: {
  form: BusinessForm;
  errors: BusinessFormErrors;
  businessTypes: BusinessTypeOption[];
  selectedType: BusinessTypeOption | undefined;
  subTypeLabel: string;
  onFormChange: (field: 'businessName' | 'businessTypeId', value: string) => void;
  onToggleSubType: (subTypeId: string) => void;
  onPickPhoto: () => void;
}) {
  const { t } = useT();
  return (
    <View>
      <Text style={styles.fieldLabel}>{t('onb.businessPhoto')}</Text>
      <UploadBox
        label={t('onb.photos')}
        uri={form.businessPhoto?.uri}
        onPress={onPickPhoto}
        error={errors.businessPhoto}
        large
      />

      <InputText
        label={t('onb.businessName')}
        placeholder={t('onb.businessNamePh')}
        value={form.businessName}
        onChangeText={value => onFormChange('businessName', value)}
        containerStyle={styles.fieldSpacing}
        labelStyle={styles.compactLabel}
        inputStyle={styles.inputText}
        error={errors.businessName}
      />
      <Select
        label={t('onb.businessType')}
        placeholder=""
        options={businessTypes.map(type => ({
          label: type.name,
          value: type._id,
        }))}
        value={form.businessTypeId}
        onChange={value => onFormChange('businessTypeId', value)}
        containerStyle={styles.fieldSpacing}
        labelStyle={styles.compactLabel}
        error={errors.businessTypeId}
      />
      {selectedType && selectedType.subTypes.length > 0 ? (
        <View style={styles.fieldSpacing}>
          <Text style={styles.compactLabel}>{subTypeLabel}</Text>
          <Text style={styles.subTypeHint}>{t('onb.subTypesHint')}</Text>
          <View style={styles.chipWrap}>
            {selectedType.subTypes.map(subType => {
              const selected = form.subTypeIds.includes(subType._id);
              return (
                <TouchableOpacity
                  key={subType._id}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => onToggleSubType(subType._id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={subType.name}
                >
                  <Text
                    style={[styles.chipText, selected && styles.chipTextSelected]}
                  >
                    {subType.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {errors.subTypeIds ? (
            <Text style={styles.errorText}>{errors.subTypeIds}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function LocationDetailsStep({
  form,
  errors,
  onFormChange,
  onCoordinatesChange,
}: {
  form: LocationForm;
  errors: LocationFormErrors;
  onFormChange: (
    field: Exclude<keyof LocationForm, 'coordinates'>,
    value: string,
  ) => void;
  onCoordinatesChange: (coordinates: MapCoordinates | null) => void;
}) {
  return (
    <View>
      <OwnerAddressFields
        value={form}
        errors={errors}
        onChange={onFormChange}
        onCoordinatesChange={onCoordinatesChange}
      />
    </View>
  );
}

function BusinessHoursStep({
  hours,
  errors,
  screenError,
  onToggleDay,
  onOpenTimePicker,
}: {
  hours: Record<string, DayHours>;
  errors: HoursFormErrors;
  screenError: string;
  onToggleDay: (day: string) => void;
  onOpenTimePicker: (day: string, field: 'openTime' | 'closeTime') => void;
}) {
  const { t } = useT();
  return (
    <View style={styles.hoursList}>
      {screenError ? <Text style={styles.errorText}>{screenError}</Text> : null}
      {DAYS.map(day => {
        const config = hours[day];
        const dayErrors = errors[day];
        const dayError =
          dayErrors?.openTime && dayErrors?.closeTime
            ? t('onb.errBothTimes')
            : dayErrors?.openTime || dayErrors?.closeTime;
        const dayLabel = t(`onb.day.${day}` as TranslationKey);

        return (
          <View key={day} style={styles.dayBlock}>
            <View style={styles.dayRow}>
              <Text style={styles.dayName}>{dayLabel}</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                style={[
                  styles.timeBox,
                  dayErrors?.openTime ? styles.timeBoxError : null,
                ]}
                disabled={!config.enabled}
                onPress={() => onOpenTimePicker(day, 'openTime')}
              >
                <Text style={styles.timeText}>
                  {config.enabled ? config.openTime : t('onb.closed')}
                </Text>
              </TouchableOpacity>
              <Text style={styles.timeSeparator}>{t('onb.to')}</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                style={[
                  styles.timeBox,
                  dayErrors?.closeTime ? styles.timeBoxError : null,
                ]}
                disabled={!config.enabled}
                onPress={() => onOpenTimePicker(day, 'closeTime')}
              >
                <Text style={styles.timeText}>
                  {config.enabled ? config.closeTime : '—'}
                </Text>
              </TouchableOpacity>
              <Switch
                accessibilityLabel={`${dayLabel} open`}
                value={config.enabled}
                onValueChange={() => onToggleDay(day)}
                trackColor={{ false: colors.borderDark, true: colors.primary }}
                thumbColor={colors.textLight}
                ios_backgroundColor={colors.borderDark}
                style={styles.switch}
              />
            </View>
            {dayError ? (
              <Text style={styles.dayErrorText}>{dayError}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function DocumentsStep({
  documents,
  errors,
  onPickDocument,
}: {
  documents: DocumentForm;
  errors: DocumentFormErrors;
  onPickDocument: (target: PickerTarget) => void;
}) {
  const { t } = useT();
  return (
    <View>
      <Text style={styles.fieldLabel}>{t('onb.tradeLicense')}</Text>
      <UploadBox
        label={t('onb.upload')}
        uri={documents.tradeLicense?.uri}
        onPress={() => onPickDocument('tradeLicense')}
        error={errors.tradeLicense}
      />

      <Text style={styles.fieldLabel}>{t('onb.fssaiCert')}</Text>
      <UploadBox
        label={t('onb.upload')}
        uri={documents.fssaiCertificate?.uri}
        onPress={() => onPickDocument('fssaiCertificate')}
        error={errors.fssaiCertificate}
      />

      <Text style={styles.fieldLabel}>{t('onb.idProof')}</Text>
      <UploadBox
        label={t('onb.upload')}
        uri={documents.idProof?.uri}
        onPress={() => onPickDocument('idProof')}
        error={errors.idProof}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.screen,
  },
  headerContent: {
    paddingBottom: 18,
  },
  heading: {
    color: colors.secondary,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
  },
  subHeading: {
    color: colors.textLight,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  stepper: {
    marginTop: 24,
  },
  stepperBars: {
    flexDirection: 'row',
    gap: 8,
  },
  stepperTrack: {
    flex: 1,
    height: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  stepperTrackDone: {
    backgroundColor: colors.secondary,
  },
  stepperText: {
    marginTop: 8,
    color: colors.textLight,
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingTop: 30,
    paddingBottom: 84,
  },
  fieldLabel: {
    color: colors.textDark,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
    marginBottom: 14,
  },
  compactLabel: {
    color: colors.textDark,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
  },
  subTypeHint: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: -4,
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.textLight,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  chipText: {
    color: colors.textDark,
    fontSize: 13,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: colors.textLight,
  },
  inputField: {
    marginBottom: 18,
  },
  inputText: {
    fontSize: 12,
    paddingVertical: 9,
  },
  fieldSpacing: {
    marginBottom: 22,
  },
  uploadBox: {
    height: scale(90),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
    overflow: 'hidden',
  },
  uploadBoxError: {
    borderColor: colors.error,
  },
  uploadBoxErrorSpacing: {
    marginBottom: 0,
  },
  photoUploadBox: {
    height: scale(94),
  },
  uploadPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  uploadLabel: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  uploadPreview: {
    width: '100%',
    height: '100%',
  },
  locationRow: {
    flexDirection: 'row',
    gap: 24,
  },
  locationHalf: {
    flex: 1,
  },
  mapBox: {
    height: vh(24),
    minHeight: 190,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.primaryLight,
    position: 'relative',
  },
  mapBoxError: {
    borderWidth: 1,
    borderColor: colors.error,
  },
  hoursList: {
    paddingTop: 18,
  },
  dayBlock: {
    marginBottom: 4,
  },
  dayRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayName: {
    flex: 1,
    color: colors.textDark,
    fontSize: 12,
    fontWeight: '500',
  },
  timeBox: {
    width: 68,
    height: 38,
    borderWidth: 1,
    borderColor: colors.borderDark,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  timeBoxError: {
    borderColor: colors.error,
  },
  timeText: {
    color: colors.textMuted,
    fontSize: 11,
  },
  dayErrorText: {
    color: colors.error,
    fontSize: 11,
    lineHeight: 14,
    marginLeft: 0,
    marginTop: -2,
    marginBottom: 6,
  },
  timeSeparator: {
    width: 22,
    textAlign: 'center',
    color: colors.textDark,
    fontSize: 12,
  },
  switch: {
    marginLeft: 12,
    transform: [{ scaleX: 0.7 }, { scaleY: 0.7 }],
  },
  continueButton: {
    height: 47,
    borderRadius: 7,
    backgroundColor: colors.primary,
    marginTop: 'auto',
  },
  continueButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timeSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: vh(58),
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 26,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 16,
  },
  timeSheetTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  timeOption: {
    paddingVertical: 9,
    alignItems: 'center',
  },
  timeOptionText: {
    color: colors.text,
    fontSize: 14,
  },
  cancelTimeButton: {
    alignItems: 'center',
    paddingTop: 8,
  },
  cancelTimeText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '700',
  },
});
