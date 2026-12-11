import { useState, useEffect, useRef } from 'react';
import { Dialog, Input } from '@/shared/ui';

interface CreatePlaylistModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => void | Promise<unknown>;
  initialName?: string;
}

export function CreatePlaylistModal({
  visible,
  onClose,
  onCreate,
  initialName,
}: CreatePlaylistModalProps) {
  const [playlistName, setPlaylistName] = useState('');

  const submitting = useRef(false);

  useEffect(() => {
    if (visible) {
      setPlaylistName(initialName || '');
    }
  }, [visible, initialName]);

  const handleConfirm = async () => {
    const trimmed = playlistName.trim();
    if (!trimmed || submitting.current) return;
    submitting.current = true;
    try {
      await onCreate(trimmed);
      onClose();
    } catch {
      // The playlist provider reports save errors.
    } finally {
      submitting.current = false;
    }
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={initialName ? "Rename Playlist" : "New Playlist"}
      description="Give your collection a memorable name"
      cancelText="Cancel"
      confirmText={initialName ? "Save" : "Create"}
      confirmVariant="primary"
      onConfirm={handleConfirm}
    >
      <Input
        placeholder="e.g. Late Night Drives"
        value={playlistName}
        onChangeText={setPlaylistName}
        autoFocus={true}
        maxLength={40}
        onSubmitEditing={handleConfirm}
        returnKeyType="done"
      />
    </Dialog>
  );
}
