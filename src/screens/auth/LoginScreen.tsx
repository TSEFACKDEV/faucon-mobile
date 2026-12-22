import { useState, useEffect } from 'react';
import * as Yup from 'yup';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/authStore';
import { getLoginSchema } from '../../utils/validationSchemas';
import { getErrorMessage } from '../../utils/errors';
import { useToastStore } from '../../store/toastStore';
import InputField from '../../components/ui/InputField';
import Button from '../../components/ui/Button';
import AuthShell, { AuthFooterLink } from '../../components/ui/AuthShell';
import { useI18n } from '../../i18n';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;
type LoginValues = { email: string; password: string };

const initialValues: LoginValues = { email: '', password: '' };

// State local par champ plutôt que Formik : aucun contexte partagé ne
// re-rend les champs voisins à chaque frappe (vol de focus Android évité).
export default function LoginScreen() {
  const { t, tr, language } = useI18n();
  const navigation = useNavigation<Nav>();
  const { setUser, setTokens } = useAuthStore();

  const [values, setValues] = useState<LoginValues>(initialValues);
  const [errors, setErrors] = useState<Partial<LoginValues>>({});
  const [submitting, setSubmitting] = useState(false);

  // Les messages de validation sont figés dans la langue au moment du
  // clic : un changement de langue en cours de saisie ne doit pas laisser
  // des erreurs dans l'ancienne langue sous des libellés traduits.
  useEffect(() => { setErrors({}); }, [language]);

  const setField = (name: keyof LoginValues) => (text: string) => {
    setValues((v) => ({ ...v, [name]: text }));
  };

  const handleLogin = async () => {
    setErrors({});

    let validated: LoginValues;
    try {
      validated = await getLoginSchema(language).validate(values, { abortEarly: false });
    } catch (err) {
      const fieldErrors: Partial<LoginValues> = {};
      if (err instanceof Yup.ValidationError) {
        err.inner.forEach((e) => {
          const path = e.path as keyof LoginValues | undefined;
          if (path && !fieldErrors[path]) fieldErrors[path] = e.message;
        });
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await authService.login(validated);
      const { user, tokens } = response;
      await setTokens(tokens.accessToken, tokens.refreshToken);
      setUser(user);
    } catch (error: any) {
      const message = getErrorMessage(error, t('login.error'));
      // Seule une erreur d'identifiants est rattachée au champ mot de passe ;
      // une panne réseau est signalée par un toast.
      if (message.toLowerCase().includes('incorrect')) {
        setErrors((e) => ({ ...e, password: message }));
      } else {
        useToastStore.getState().show(message, 'danger');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={
        <AuthFooterLink
          prompt={t('login.noAccount')}
          action={t('login.signup')}
          onPress={() => navigation.navigate('Register')}
        />
      }
    >
      <InputField
        label={t('login.email')}
        icon="mail-outline"
        placeholder={t('login.emailPlaceholder')}
        keyboardType="email-address"
        autoComplete="email"
        value={values.email}
        onChangeText={setField('email')}
        error={errors.email}
      />
      <InputField
        label={t('login.password')}
        icon="lock-closed-outline"
        placeholder={t('login.passwordPlaceholder')}
        isPassword
        autoComplete="current-password"
        value={values.password}
        onChangeText={setField('password')}
        error={errors.password}
      />

      <Button
        label={t('login.submit')}
        onPress={handleLogin}
        loading={submitting}
        size="lg"
        style={{ marginTop: 8 }}
      />
    </AuthShell>
  );
}
