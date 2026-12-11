import * as MediaLibrary from 'expo-media-library/legacy';
import { PermissionStatus } from 'expo';
import { Platform } from 'react-native';

export interface PermissionStatusResult {
  granted: boolean;
  canAskAgain: boolean;
  status: PermissionStatus;
}

/**
 * Checks current audio media permission status.
 * Uses expo-media-library/legacy which is bundled in Expo Go and native builds.
 */
export async function checkAudioPermissions(): Promise<PermissionStatusResult> {
  if (Platform.OS === 'web') {
    return {
      granted: true,
      canAskAgain: true,
      status: PermissionStatus.GRANTED,
    };
  }

  try {
    const res = await MediaLibrary.getPermissionsAsync(false, ['audio']);
    return {
      granted: res.granted,
      canAskAgain: res.canAskAgain,
      status: res.status,
    };
  } catch (err) {
    console.warn('Error checking media permissions:', err);
    return {
      granted: false,
      canAskAgain: true,
      status: PermissionStatus.UNDETERMINED,
    };
  }
}

/**
 * Requests audio media permissions from the user.
 */
export async function requestAudioPermissions(): Promise<PermissionStatusResult> {
  if (Platform.OS === 'web') {
    return {
      granted: true,
      canAskAgain: true,
      status: PermissionStatus.GRANTED,
    };
  }

  try {
    const res = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    return {
      granted: res.granted,
      canAskAgain: res.canAskAgain,
      status: res.status,
    };
  } catch (err) {
    console.warn('Error requesting media permissions:', err);
    return {
      granted: false,
      canAskAgain: false,
      status: PermissionStatus.DENIED,
    };
  }
}
