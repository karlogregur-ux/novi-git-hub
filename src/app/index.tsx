import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../lib/supabase';

type Note = {
  id: string;
  content: string;
};

export default function Index() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Stanja za prijavu / registraciju
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  // Stanja za bilješke
  const [notes, setNotes] = useState<Note[]>([]);
  const [content, setContent] = useState('');
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // 1. Provjeri sesiju pri pokretanju i prati promjene (prijava / odjava)
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        setNotes([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Učitaj bilješke čim se korisnik prijavi
  useEffect(() => {
    if (!session?.user) return;

    let active = true;
    setLoadingNotes(true);
    setMessage('');

    async function loadNotes() {
      try {
        const { data, error } = await supabase
          .from('notes')
          .select('id, content')
          .eq('user_id', session!.user.id);

        if (error) throw error;

        if (active) {
          setNotes(data ?? []);
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Učitavanje bilješki nije uspjelo.'
          );
        }
      } finally {
        if (active) setLoadingNotes(false);
      }
    }

    loadNotes();

    return () => {
      active = false;
    };
  }, [session]);

  // --- FUNKCIJE ZA AKAUNT ---
  async function handleSignIn() {
    if (!email.trim() || !password) {
      setAuthMessage('Unesi email i lozinku.');
      return;
    }
    setAuthLoading(true);
    setAuthMessage('');

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) setAuthMessage(error.message);
    setAuthLoading(false);
  }

  async function handleSignUp() {
    if (!email.trim() || password.length < 6) {
      setAuthMessage('Unesi ispravan email i lozinku (min. 6 znakova).');
      return;
    }
    setAuthLoading(true);
    setAuthMessage('');

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    if (error) {
      setAuthMessage(error.message);
    } else if (!data.session) {
      setAuthMessage('Akaunt je kreiran! Provjeri email ili isključi Confirm Email u Supabaseu.');
    }
    setAuthLoading(false);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setEmail('');
    setPassword('');
    setMessage('');
  }

  // --- FUNKCIJA ZA SPREMANJE BILJEŠKE ---
  async function saveNote() {
    const text = content.trim();
    const userId = session?.user?.id;
    if (!text || !userId || saving) return;

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase
        .from('notes')
        .insert({
          content: text,
          user_id: userId,
        })
        .select('id, content')
        .single();

      if (error) throw error;

      setNotes((previous) => [data, ...previous]);
      setContent('');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Spremanje bilješke nije uspjelo.'
      );
    } finally {
      setSaving(false);
    }
  }

  // Ekran dok se provjerava prijava
  if (authChecking) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  // EKRAN ZA PRIJAVU I REGISTRACIJU (ako korisnik nije prijavljen)
  if (!session) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.heading}>Moje bilješke</Text>
        <Text style={styles.subtitle}>Prijavi se ili napravi novi akaunt</Text>

        <TextInput
          style={styles.authInput}
          placeholder="Email adresa"
          placeholderTextColor="#777"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!authLoading}
        />

        <TextInput
          style={styles.authInput}
          placeholder="Lozinka (min. 6 znakova)"
          placeholderTextColor="#777"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          editable={!authLoading}
        />

        <Button
          title={authLoading ? 'Prijava...' : 'Prijavi se'}
          onPress={handleSignIn}
          disabled={authLoading}
        />

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={handleSignUp}
          disabled={authLoading}
        >
          <Text style={styles.secondaryBtnText}>Kreiraj novi akaunt</Text>
        </TouchableOpacity>

        {!!authMessage && <Text style={styles.error}>{authMessage}</Text>}
      </ScrollView>
    );
  }

  // EKRAN S BILJEŠKAMA (kad je korisnik prijavljen)
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.userEmail} numberOfLines={1}>
          {session.user.email}
        </Text>
        <TouchableOpacity onPress={handleSignOut}>
          <Text style={styles.logoutText}>Odjava</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.heading}>Moje bilješke</Text>

      {loadingNotes ? (
        <Text>Učitavanje bilješki...</Text>
      ) : (
        <>
          <TextInput
            style={styles.input}
            placeholder="Napiši bilješku..."
            placeholderTextColor="#777"
            value={content}
            onChangeText={setContent}
            multiline
            editable={!saving}
          />

          <Button
            title={saving ? 'Spremanje...' : 'Spremi bilješku'}
            onPress={saveNote}
            disabled={!content.trim() || saving}
          />

          <Text style={styles.subheading}>Spremljene bilješke</Text>

          {notes.length === 0 && (
            <Text>Nema bilješki. Napiši prvu bilješku iznad.</Text>
          )}

          {notes.map((note) => (
            <View key={note.id} style={styles.note}>
              <Text style={styles.noteText}>{note.content}</Text>
            </View>
          ))}
        </>
      )}

      {!!message && <Text style={styles.error}>{message}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    padding: 24,
    paddingTop: 50,
    gap: 16,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  userEmail: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    maxWidth: '75%',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#b91c1c',
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 16,
    color: '#555',
    marginTop: -8,
  },
  subheading: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 12,
  },
  authInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#111',
  },
  secondaryBtn: {
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2563eb',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#2563eb',
    fontWeight: '600',
    fontSize: 15,
  },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
    color: '#111',
  },
  note: {
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  noteText: {
    fontSize: 16,
    color: '#111',
  },
  error: {
    color: '#b91c1c',
  },
});
