import { useState, useEffect, useRef } from 'react';
import { Dialog, Input } from '@/shared/ui';

interface CreatePlaylistModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => void | Promise<unknown>;
  initialName?: string;
  title?: string;
  description?: string;
}

export function CreatePlaylistModal({
  visible,
  onClose,
  onCreate,
  initialName,
  title,
  description = "Give your collection a memorable name",
}: CreatePlaylistModalProps) {
  const [playlistName, setPlaylistName] = useState('');
  const [nameError, setNameError] = useState(false);

  const submitting = useRef(false);

  useEffect(() => {
    if (visible) {
      setPlaylistName(initialName || '');
      setNameError(false);
    }
  }, [visible, initialName]);

  const handleConfirm = async () => {
    const trimmed = playlistName.trim();
    if (submitting.current) return;
    if (!trimmed) {
      setNameError(true);
      return;
    }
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
      title={title ?? (initialName ? "Rename Playlist" : "New Playlist")}
      description={description}
      cancelText="Cancel"
      confirmText={initialName ? "Save" : "Create"}
      confirmVariant="primary"
      onConfirm={handleConfirm}
    >
      <Input
        placeholder="e.g. Late Night Drives"
        value={playlistName}
        error={nameError ? 'Enter a playlist name' : undefined}
        onChangeText={(name) => { setPlaylistName(name); setNameError(false); }}
        autoFocus={true}
        maxLength={40}
        onSubmitEditing={handleConfirm}
        returnKeyType="done"
      />
    </Dialog>
  );
}
