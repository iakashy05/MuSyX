import React, { useState, useEffect } from 'react';
import { Dialog, Input } from '@/components/ui';

interface CreatePlaylistModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}

export function CreatePlaylistModal({
  visible,
  onClose,
  onCreate,
}: CreatePlaylistModalProps) {
  const [playlistName, setPlaylistName] = useState('');

  useEffect(() => {
    if (visible) {
      setPlaylistName('');
    }
  }, [visible]);

  const handleConfirm = () => {
    const trimmed = playlistName.trim();
    if (trimmed) {
      onCreate(trimmed);
      onClose();
    }
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title="New Playlist"
      description="Give your collection a memorable name"
      cancelText="Cancel"
      confirmText="Create"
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
