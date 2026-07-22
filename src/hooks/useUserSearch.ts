import { useState, useEffect, useRef } from 'react';
import { collection, query, where, getDocs, limit, or } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface SearchUser {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  about?: string;
}

export function useUserSearch(debounceMs: number = 500) {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<SearchUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const handler = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      
      try {
        const usersRef = collection(db, 'users');
        
        // Exact email match OR prefix display name match
        // Note: Real-world prefix matching requires a dedicated search index (Algolia/MeiliSearch) 
        // or array-based tokenization in Firestore. For this demo, we do a basic bound query on displayName.
        const term = searchTerm.trim();
        const endTerm = term + '\uf8ff';

        // Firebase limit: combining multiple inequality fields requires composite indices.
        // As a highly optimized robust fallback without configuring deep composite indices:
        // Query 1: By Email (Prefix)
        const emailQ = query(
          usersRef, 
          where('email', '>=', term),
          where('email', '<=', endTerm),
          limit(5)
        );
        // Query 2: By Display Name (Prefix)
        const nameQ = query(
          usersRef, 
          where('displayName', '>=', term),
          where('displayName', '<=', endTerm),
          limit(10)
        );

        const [emailSnap, nameSnap] = await Promise.all([
          getDocs(emailQ),
          getDocs(nameQ)
        ]);

        const mergedMap = new Map<string, SearchUser>();

        emailSnap.forEach(doc => mergedMap.set(doc.id, doc.data() as SearchUser));
        nameSnap.forEach(doc => mergedMap.set(doc.id, doc.data() as SearchUser));

        setResults(Array.from(mergedMap.values()));
      } catch (err) {
        console.error("User search failed:", err);
        setError("Failed to search users.");
      } finally {
        setIsSearching(false);
      }
    }, debounceMs);

    return () => clearTimeout(handler);
  }, [searchTerm, debounceMs]);

  return { searchTerm, setSearchTerm, results, isSearching, error };
}
