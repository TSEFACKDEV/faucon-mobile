import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';

// Composant purement contrôlé, sans dépendance à Formik : value/onChangeText/
// error viennent du parent (state local ou adaptateur Formik — voir
// FormikInputField.tsx). Un champ qui garde son propre état de focus évite
// qu'une saisie sur un champ ne re-rende les champs voisins.
interface InputFieldProps extends TextInputProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  isPassword?: boolean;
  error?: string;
}

export default function InputField({
  label,
  icon,
  isPassword = false,
  error,
  onFocus: onFocusProp,
  onBlur: onBlurProp,
  ...rest
}: InputFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const hasError = Boolean(error);

  const onFocus = (e: any) => {
    setIsFocused(true);
    onFocusProp?.(e);
  };

  const onBlur = (e: any) => {
    setIsFocused(false);
    onBlurProp?.(e);
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>

      <View style={[
        styles.inputRow,
        isFocused && styles.inputFocused,
        hasError && styles.inputError,
      ]}>
        {icon && (
          <Ionicons
            name={icon}
            size={17}
            color={hasError ? Colors.dangerStrong : isFocused ? Colors.primary : Colors.textMuted}
            style={styles.icon}
          />
        )}

        <TextInput
          style={styles.input}
          onFocus={onFocus}
          onBlur={onBlur}
          secureTextEntry={isPassword && !showPassword}
          placeholderTextColor={Colors.neutral500}
          autoCapitalize="none"
          // L'autofill Android entre en conflit avec react-native-screens ;
          // les formulaires ayant déjà leur validation, on le désactive.
          importantForAutofill="no"
          {...rest}
        />

        {isPassword && (
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={Colors.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>

      {hasError && (
        <Text style={styles.errorText}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  label: {
    fontFamily: Fonts.monoMedium,
    fontSize: 10,
    color: Colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 3,
    paddingHorizontal: 12,
    height: 50,
  },
  inputFocused: {
    borderColor: Colors.primary,
  },
  inputError: {
    borderColor: Colors.danger,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.dangerStrong,
    marginTop: 4,
  },
});
