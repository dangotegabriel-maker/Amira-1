import React, { useState } from 'react';
import { View, StyleSheet, Alert, Image } from 'react-native';
import { Text } from '../../components/ThemedText';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../../theme/COLORS';
import { Plus, ShieldCheck, X } from 'lucide-react-native';
import { Button, Card, Pressy, UI } from '../../components/ui';
import SetupFrame from './SetupFrame';

const PhotoUploadScreen = ({ navigation }) => {
  const [photos, setPhotos] = useState(Array(6).fill(null));

  const pickImage = async (index) => {
    Alert.alert(
      "Add Photo",
      "Choose a source",
      [
        {
          text: "Camera",
          onPress: () => openCamera(index)
        },
        {
          text: "Gallery",
          onPress: () => openGallery(index)
        },
        {
          text: "Cancel",
          style: "cancel"
        }
      ]
    );
  };

  const openCamera = async (index) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'We need camera permissions to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 5], quality: 0.8 });
    if (!result.canceled) {
      const newPhotos = [...photos];
      newPhotos[index] = result.assets[0].uri;
      setPhotos(newPhotos);
    }
  };

  const openGallery = async (index) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'We need gallery permissions to choose a photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [4, 5], quality: 0.8 });
    if (!result.canceled) {
      const newPhotos = [...photos];
      newPhotos[index] = result.assets[0].uri;
      setPhotos(newPhotos);
    }
  };

  const removePhoto = (index) => {
    const newPhotos = [...photos];
    newPhotos[index] = null;
    setPhotos(newPhotos);
  };

  const photoCount = photos.filter(p => p !== null).length;

  return <SetupFrame title="Add your photos" lead="Add at least 2. Clear face photos get more calls."
    footer={<Button title={`Continue · ${photoCount} of ${photos.length}`} disabled={photoCount < 2} onPress={() => Alert.alert('Deferred', 'Photo onboarding will return with the V2 media pipeline.')} />}>
    <View style={styles.grid}>
      {photos.map((photo, i) => <Pressy key={i} accessibilityLabel={photo ? `Photo ${i + 1}` : 'Add photo'} style={[styles.cell, photo && styles.cellFull]} onPress={() => photo ? null : pickImage(i)} disabled={photo !== null}>
        {photo ? <>
          <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} />
          {i === 0 ? <View style={styles.main}><Text style={styles.mainText}>Main</Text></View> : null}
          <Pressy accessibilityLabel="Remove photo" style={styles.remove} onPress={() => removePhoto(i)}><X color={COLORS.white} size={14} /></Pressy>
        </> : <Plus color={UI.mute} size={24} />}
      </Pressy>)}
    </View>
    <Card style={styles.note}><ShieldCheck color={UI.acc} size={20} /><Text style={styles.noteText}>No nudity or contact details. Photos are checked before they go live.</Text></Card>
  </SetupFrame>;
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '31.5%', height: 118, borderRadius: 14, backgroundColor: UI.sf, borderWidth: 1.5, borderStyle: 'dashed', borderColor: UI.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cellFull: { borderWidth: 0 },
  main: { position: 'absolute', left: 6, bottom: 6, backgroundColor: UI.acc, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  mainText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  remove: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, padding: 3 },
  note: { flexDirection: 'row', gap: 10, marginTop: 14 },
  noteText: { flex: 1, color: UI.mute, fontSize: 12 },
});

export default PhotoUploadScreen;
