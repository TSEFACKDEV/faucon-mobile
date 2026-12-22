import { useState, useEffect } from 'react';
import * as Yup from 'yup';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/authStore';
import { getRegisterSchema } from '../../utils/validationSchemas';
import { getErrorMessage } from '../../utils/errors';
import { useToastStore } from '../../store/toastStore';
import InputField from '../../components/ui/InputField';
import Button from '../../components/ui/Button';
import AuthShell, { AuthFooterLink } from '../../components/ui/AuthShell';
import { useI18n } from '../../i18n';

// Le serveur renvoie un message ciblé : on le rattache au champ concerné
// plutôt que systématiquement à l'email.
const routeRegisterError = (message: string): 'userName' | 'email' | 'password' | null => {
  const m = message.toLowerCase();
  if (m.includes('utilisateur') || m.includes('pseudo') || m.includes('username')) return 'userName';
  if (m.includes('email') || m.includes('e-mail')) return 'email';
  if (m.includes('mot de passe') || m.includes('password')) return 'password';
  return null;
};

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Register'>;
type RegisterValues = {
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

const initialValues: RegisterValues = {
  userName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export default function RegisterScreen() {
  const { tr, language } = useI18n();
  const navigation = useNavigation<Nav>();
  const { setUser, setTokens } = useAuthStore();

  const [values, setValues] = useState<RegisterValues>(initialValues);
  const [errors, setErrors] = useState<Partial<RegisterValues>>({});
  const [submitting, setSubmitting] = useState(false);

  // Les messages de validation sont figés dans la langue au moment du
  // clic : un changement de langue en cours de saisie ne doit pas laisser
  // des erreurs dans l'ancienne langue sous des libellés traduits.
  useEffect(() => { setErrors({}); }, [language]);

  const setField = (name: keyof RegisterValues) => (text: string) => {
    setValues((v) => ({ ...v, [name]: text }));
  };

  const handleRegister = async () => {
    setErrors({});

    let validated: RegisterValues;
    try {
      validated = await getRegisterSchema(language).validate(values, { abortEarly: false });
    } catch (err) {
      const fieldErrors: Partial<RegisterValues> = {};
      if (err instanceof Yup.ValidationError) {
        err.inner.forEach((e) => {
          const path = e.path as keyof RegisterValues | undefined;
          if (path && !fieldErrors[path]) fieldErrors[path] = e.message;
        });
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await authService.register({
        userName: validated.userName,
        email: validated.email,
        password: validated.password,
      });

      const { user, tokens } = response;
      await setTokens(tokens.accessToken, tokens.refreshToken);
      // Le passage à « Connecter un traceur » est géré par RootNavigator
      // dès que isAuthenticated passe à true.
      setUser(user);
    } catch (error: any) {
      const message = getErrorMessage(
        error,
        tr(
          'Impossible de créer votre compte pour le moment. Réessayez dans un instant.',
          'Unable to create your account right now. Try again in a moment.'
        )
      );
      const field = routeRegisterError(message);
      if (field) {
        setErrors((e) => ({ ...e, [field]: message }));
      } else {
        useToastStore.getState().show(message, 'danger');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={tr('Créer un compte', 'Create an account')}
      subtitle={tr('Inscrivez-vous pour commencer le suivi', 'Sign up to start monitoring')}
      footer={
        <AuthFooterLink
          prompt={tr('Déjà un compte ?', 'Already have an account?')}
          action={tr('Se connecter', 'Sign in')}
          onPress={() => navigation.navigate('Login')}
        />
      }
    >
      <InputField
        label={tr('Nom d’utilisateur', 'Username')}
        icon="person-outline"
        placeholder="johndoe"
        autoComplete="username"
        value={values.userName}
        onChangeText={setField('userName')}
        error={errors.userName}
      />
      <InputField
        label={tr('Adresse email', 'Email address')}
        icon="mail-outline"
        placeholder="john@email.com"
        keyboardType="email-address"
        autoComplete="email"
        value={values.email}
        onChangeText={setField('email')}
        error={errors.email}
      />
      <InputField
        label={tr('Mot de passe', 'Password')}
        icon="lock-closed-outline"
        placeholder={tr('Min. 8 caractères', 'At least 8 characters')}
        isPassword
        autoComplete="new-password"
        value={values.password}
        onChangeText={setField('password')}
        error={errors.password}
      />
      <InputField
        label={tr('Confirmer le mot de passe', 'Confirm password')}
        icon="shield-checkmark-outline"
        placeholder={tr('Répéter le mot de passe', 'Repeat the password')}
        isPassword
        value={values.confirmPassword}
        onChangeText={setField('confirmPassword')}
        error={errors.confirmPassword}
      />

      <Button
        label={tr('S’inscrire', 'Sign up')}
        onPress={handleRegister}
        loading={submitting}
        size="lg"
        style={{ marginTop: 8 }}
      />
    </AuthShell>
  );
}
