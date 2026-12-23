import { useCallback, useEffect, useState } from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

type GenreRow = {
    ID: number;
    NAME: string;
};

type BookRow = {
    ID: number;
    TITLE: string;
    AUTHOR: string;
    IS_READ: 0 | 1;
    GENRE_NAME: string;
};

type Progress = {
    MAX: number;
    CURRENT: number;
};

export default function MainScreen() {
    const db = useSQLiteContext();

    const [genres, setGenres] = useState<GenreRow[]>([]);
    const [books, setBooks] = useState<BookRow[]>([]);
    const [genreName, setGenreName] = useState('');
    const [title, setTitle] = useState('');
    const [author, setAuthor] = useState('');
    const [filterGenreId, setFilterGenreId] = useState<number | null>(null);
    const [bookGenreId, setBookGenreId] = useState<number | null>(null);
    const [progress, setProgress] = useState<Progress | null>(null);

    const fetchGenres = useCallback(
        () => db.getAllAsync<GenreRow>('SELECT * FROM GENRES ORDER BY NAME'),
        [db]
    );

    const fetchBooks = useCallback(async (selectedGenreId: number | null = filterGenreId) => {
        const genreFilter = selectedGenreId === null ? '' : 'WHERE BOOKS.GENRE_ID = ?';
        const query = `
            SELECT
                BOOKS.ID,
                BOOKS.TITLE,
                BOOKS.AUTHOR,
                BOOKS.IS_READ,
                GENRES.NAME AS GENRE_NAME
            FROM BOOKS
            INNER JOIN GENRES ON BOOKS.GENRE_ID = GENRES.ID
            ${genreFilter}
            ORDER BY BOOKS.ID DESC
        `;

        return selectedGenreId === null
            ? db.getAllAsync<BookRow>(query)
            : db.getAllAsync<BookRow>(query, [selectedGenreId]);
    }, [db, filterGenreId]);

    const fetchProgress = useCallback(async () => {
        const row = await db.getFirstAsync<Progress>(`
            SELECT
                COUNT(*) AS MAX,
                COALESCE(SUM(CASE WHEN IS_READ = 1 THEN 1 ELSE 0 END), 0) AS CURRENT
            FROM BOOKS
        `);

        return row ?? { MAX: 0, CURRENT: 0 };
    }, [db]);

    async function createBook() {
        const trimmedTitle = title.trim();
        const trimmedAuthor = author.trim();
        if (!trimmedTitle || !trimmedAuthor || bookGenreId === null) return;

        await db.runAsync(
            'INSERT INTO BOOKS (TITLE, AUTHOR, GENRE_ID) VALUES (?, ?, ?)',
            [trimmedTitle, trimmedAuthor, bookGenreId]
        );

        setTitle('');
        setAuthor('');
        setBookGenreId(null);
        setBooks(await fetchBooks());
        setProgress(await fetchProgress());
    }

    async function createGenre() {
        const trimmedName = genreName.trim();
        if (!trimmedName) return;

        await db.runAsync('INSERT INTO GENRES (NAME) VALUES (?)', [trimmedName]);

        setGenreName('');
        setGenres(await fetchGenres());
        setBooks(await fetchBooks());
        setProgress(await fetchProgress());
    }

    const toggleRead = async (id: number) => {
        await db.runAsync(
            `UPDATE BOOKS
            SET IS_READ = CASE WHEN IS_READ = 1 THEN 0 ELSE 1 END
            WHERE ID = ?`,
            [id]
        );
        setBooks(await fetchBooks());
        setProgress(await fetchProgress());
    };

    const delBook = async (id: number) => {
        await db.runAsync('DELETE FROM BOOKS WHERE ID = ?', [id]);
        setBooks(await fetchBooks());
        setProgress(await fetchProgress());
    };

    useEffect(() => {
        let isCurrent = true;
        void Promise.all([fetchGenres(), fetchProgress()]).then(([loadedGenres, loadedProgress]) => {
            if (isCurrent) {
                setGenres(loadedGenres);
                setProgress(loadedProgress);
            }
        });

        return () => {
            isCurrent = false;
        };
    }, [fetchGenres, fetchProgress]);

    useEffect(() => {
        let isCurrent = true;
        void fetchBooks().then((loadedBooks) => {
            if (isCurrent) setBooks(loadedBooks);
        });

        return () => {
            isCurrent = false;
        };
    }, [fetchBooks]);

    const readCount = progress?.CURRENT ?? 0;
    const totalCount = progress?.MAX ?? 0;
    const readPercent = totalCount === 0 ? 0 : (readCount / totalCount) * 100;

    return (
        <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
        >
            <View style={styles.header}>
                <View style={styles.headerIcon}>
                    <Text style={styles.headerIconText}>B</Text>
                </View>
                <Text style={styles.eyebrow}>ТВОЯ ОСОБИСТА БІБЛІОТЕКА</Text>
                <Text style={styles.heading}>Книжкова полиця</Text>
                <Text style={styles.subtitle}>Збирай улюблені історії в одному місці.</Text>
            </View>

            <View style={styles.progressCard}>
                <View style={styles.progressTop}>
                    <View>
                        <Text style={styles.progressLabel}>ТВІЙ ПРОГРЕС</Text>
                        <Text style={styles.progressTitle}>
                            Прочитано {readCount} з {totalCount}
                        </Text>
                    </View>
                    <Text style={styles.progressPercent}>{Math.round(readPercent)}%</Text>
                </View>
                <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${readPercent}%` }]} />
                </View>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Додати книгу</Text>
                <View style={styles.formCard}>
                    <TextInput
                        accessibilityLabel="Назва книги"
                        onChangeText={setTitle}
                        placeholder="Назва книги"
                        placeholderTextColor="#8B8A85"
                        style={styles.input}
                        value={title}
                    />
                    <TextInput
                        accessibilityLabel="Автор книги"
                        onChangeText={setAuthor}
                        placeholder="Автор"
                        placeholderTextColor="#8B8A85"
                        style={styles.input}
                        value={author}
                    />
                    <Text style={styles.fieldLabel}>ОБЕРИ ЖАНР</Text>
                    {genres.length > 0 ? (
                        <ScrollView
                            contentContainerStyle={styles.chipRow}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                        >
                            {genres.map((genre) => (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: bookGenreId === genre.ID }}
                                    key={genre.ID}
                                    onPress={() => setBookGenreId(genre.ID)}
                                    style={[
                                        styles.chip,
                                        bookGenreId === genre.ID && styles.chipSelected,
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.chipText,
                                            bookGenreId === genre.ID && styles.chipTextSelected,
                                        ]}
                                    >
                                        {genre.NAME}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    ) : (
                        <Text style={styles.helperText}>Спершу створи жанр нижче.</Text>
                    )}
                    <Pressable
                        accessibilityRole="button"
                        disabled={!title.trim() || !author.trim() || bookGenreId === null}
                        onPress={() => void createBook()}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            (!title.trim() || !author.trim() || bookGenreId === null) &&
                                styles.buttonDisabled,
                            pressed && styles.buttonPressed,
                        ]}
                    >
                        <Text style={styles.primaryButtonText}>＋  Додати до бібліотеки</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Створи жанр</Text>
                <View style={styles.genreForm}>
                    <TextInput
                        accessibilityLabel="Назва нового жанру"
                        onChangeText={setGenreName}
                        onSubmitEditing={() => void createGenre()}
                        placeholder="Наприклад, фентезі"
                        placeholderTextColor="#8B8A85"
                        returnKeyType="done"
                        style={[styles.input, styles.genreInput]}
                        value={genreName}
                    />
                    <Pressable
                        accessibilityLabel="Додати жанр"
                        accessibilityRole="button"
                        disabled={!genreName.trim()}
                        onPress={() => void createGenre()}
                        style={({ pressed }) => [
                            styles.addGenreButton,
                            !genreName.trim() && styles.buttonDisabled,
                            pressed && styles.buttonPressed,
                        ]}
                    >
                        <Text style={styles.addGenreButtonText}>＋</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.section}>
                <View style={styles.libraryHeading}>
                    <Text style={styles.sectionTitle}>Моя бібліотека</Text>
                    <Text style={styles.bookCount}>{books.length} книг</Text>
                </View>
                <ScrollView
                    contentContainerStyle={styles.chipRow}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: filterGenreId === null }}
                        onPress={() => setFilterGenreId(null)}
                        style={[styles.chip, filterGenreId === null && styles.filterChipSelected]}
                    >
                        <Text
                            style={[
                                styles.chipText,
                                filterGenreId === null && styles.filterChipTextSelected,
                            ]}
                        >
                            Усі
                        </Text>
                    </Pressable>
                    {genres.map((genre) => (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected: filterGenreId === genre.ID }}
                            key={genre.ID}
                            onPress={() =>
                                setFilterGenreId(filterGenreId === genre.ID ? null : genre.ID)
                            }
                            style={[
                                styles.chip,
                                filterGenreId === genre.ID && styles.filterChipSelected,
                            ]}
                        >
                            <Text
                                style={[
                                    styles.chipText,
                                    filterGenreId === genre.ID && styles.filterChipTextSelected,
                                ]}
                            >
                                {genre.NAME}
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>

                <View style={styles.bookList}>
                    {books.length > 0 ? books.map((book) => (
                        <Pressable
                            accessibilityHint="Торкнись, щоб змінити статус прочитання. Утримуй, щоб видалити."
                            accessibilityRole="button"
                            key={book.ID}
                            onLongPress={() => void delBook(book.ID)}
                            onPress={() => void toggleRead(book.ID)}
                            style={({ pressed }) => [
                                styles.bookCard,
                                book.IS_READ === 1 && styles.bookCardRead,
                                pressed && styles.bookCardPressed,
                            ]}
                        >
                            <View
                                style={[
                                    styles.bookMark,
                                    book.IS_READ === 1 && styles.bookMarkRead,
                                ]}
                            />
                            <View style={styles.bookDetails}>
                                <Text
                                    numberOfLines={2}
                                    style={[
                                        styles.bookTitle,
                                        book.IS_READ === 1 && styles.bookTitleRead,
                                    ]}
                                >
                                    {book.TITLE}
                                </Text>
                                <Text numberOfLines={1} style={styles.bookAuthor}>
                                    {book.AUTHOR}
                                </Text>
                                <Text style={styles.bookGenre}>{book.GENRE_NAME}</Text>
                            </View>
                            <View
                                style={[
                                    styles.readBadge,
                                    book.IS_READ === 1 && styles.readBadgeDone,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.readBadgeText,
                                        book.IS_READ === 1 && styles.readBadgeTextDone,
                                    ]}
                                >
                                    {book.IS_READ === 1 ? 'ПРОЧИТАНО' : 'У ПЛАНАХ'}
                                </Text>
                            </View>
                        </Pressable>
                    )) : (
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyIcon}>▤</Text>
                            <Text style={styles.emptyTitle}>Тут поки порожньо</Text>
                            <Text style={styles.emptyText}>
                                Додай першу книгу, і вона з’явиться на цій полиці.
                            </Text>
                        </View>
                    )}
                </View>
                {books.length > 0 && (
                    <Text style={styles.gestureHint}>Торкнись книги · утримуй, щоб видалити</Text>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: {
        flexGrow: 1,
        backgroundColor: '#F6F4EF',
        paddingHorizontal: 20,
        paddingTop: 32,
        paddingBottom: 48,
    },
    header: {
        alignItems: 'center',
        paddingTop: 8,
        paddingBottom: 24,
    },
    headerIcon: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 52,
        height: 52,
        marginBottom: 14,
        borderRadius: 18,
        backgroundColor: '#E8E2D6',
    },
    headerIconText: {
        color: '#76583D',
        fontFamily: 'serif',
        fontSize: 28,
        fontWeight: '700',
    },
    eyebrow: {
        color: '#8B735B',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 2,
    },
    heading: {
        marginTop: 7,
        color: '#292820',
        fontFamily: 'serif',
        fontSize: 32,
        fontWeight: '700',
        textAlign: 'center',
    },
    subtitle: {
        marginTop: 6,
        color: '#77746C',
        fontSize: 14,
        textAlign: 'center',
    },
    progressCard: {
        padding: 18,
        borderRadius: 18,
        backgroundColor: '#394A3C',
    },
    progressTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    progressLabel: {
        color: '#D5DCCF',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1.4,
    },
    progressTitle: {
        marginTop: 5,
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '600',
    },
    progressPercent: {
        color: '#E9D1A5',
        fontFamily: 'serif',
        fontSize: 28,
        fontWeight: '700',
    },
    progressTrack: {
        height: 7,
        overflow: 'hidden',
        borderRadius: 8,
        backgroundColor: '#647265',
    },
    progressFill: {
        height: '100%',
        borderRadius: 8,
        backgroundColor: '#E5C796',
    },
    section: {
        marginTop: 28,
    },
    sectionTitle: {
        color: '#302F28',
        fontFamily: 'serif',
        fontSize: 22,
        fontWeight: '700',
    },
    formCard: {
        marginTop: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E9E4DA',
        borderRadius: 18,
        backgroundColor: '#FFFFFF',
    },
    input: {
        minHeight: 48,
        marginBottom: 10,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#E9E5DD',
        borderRadius: 12,
        backgroundColor: '#FBFAF7',
        color: '#302F28',
        fontSize: 15,
    },
    fieldLabel: {
        marginTop: 4,
        marginBottom: 9,
        color: '#817B70',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1.2,
    },
    chipRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
    },
    chip: {
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#E6E0D5',
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
    },
    chipSelected: {
        borderColor: '#394A3C',
        backgroundColor: '#EAF0E8',
    },
    chipText: {
        color: '#666259',
        fontSize: 13,
        fontWeight: '500',
    },
    chipTextSelected: {
        color: '#394A3C',
        fontWeight: '700',
    },
    helperText: {
        marginBottom: 12,
        color: '#817B70',
        fontSize: 13,
    },
    primaryButton: {
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 16,
        borderRadius: 12,
        backgroundColor: '#394A3C',
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    buttonDisabled: {
        opacity: 0.45,
    },
    buttonPressed: {
        opacity: 0.78,
    },
    genreForm: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 12,
    },
    genreInput: {
        flex: 1,
        marginBottom: 0,
    },
    addGenreButton: {
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: '#E8E2D6',
    },
    addGenreButtonText: {
        color: '#76583D',
        fontSize: 25,
        fontWeight: '400',
    },
    libraryHeading: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    bookCount: {
        color: '#817B70',
        fontSize: 13,
    },
    filterChipSelected: {
        borderColor: '#394A3C',
        backgroundColor: '#394A3C',
    },
    filterChipTextSelected: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    bookList: {
        gap: 10,
        marginTop: 14,
    },
    bookCard: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 96,
        padding: 14,
        borderWidth: 1,
        borderColor: '#E9E4DA',
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
    },
    bookCardRead: {
        backgroundColor: '#F0F2EC',
    },
    bookCardPressed: {
        opacity: 0.75,
    },
    bookMark: {
        width: 5,
        alignSelf: 'stretch',
        marginRight: 13,
        borderRadius: 5,
        backgroundColor: '#C9A977',
    },
    bookMarkRead: {
        backgroundColor: '#71816C',
    },
    bookDetails: {
        flex: 1,
        paddingRight: 8,
    },
    bookTitle: {
        color: '#302F28',
        fontFamily: 'serif',
        fontSize: 17,
        fontWeight: '700',
    },
    bookTitleRead: {
        color: '#596352',
    },
    bookAuthor: {
        marginTop: 3,
        color: '#77746C',
        fontSize: 13,
    },
    bookGenre: {
        marginTop: 8,
        color: '#8B735B',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    readBadge: {
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: '#F4EEE4',
    },
    readBadgeDone: {
        backgroundColor: '#E0E9DE',
    },
    readBadgeText: {
        color: '#8B735B',
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 0.4,
    },
    readBadgeTextDone: {
        color: '#52664F',
    },
    emptyState: {
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 36,
        borderWidth: 1,
        borderColor: '#E9E4DA',
        borderStyle: 'dashed',
        borderRadius: 16,
        backgroundColor: '#FBFAF7',
    },
    emptyIcon: {
        color: '#B9A98E',
        fontSize: 34,
    },
    emptyTitle: {
        marginTop: 10,
        color: '#454238',
        fontFamily: 'serif',
        fontSize: 18,
        fontWeight: '700',
    },
    emptyText: {
        marginTop: 6,
        color: '#817B70',
        fontSize: 13,
        textAlign: 'center',
    },
    gestureHint: {
        marginTop: 14,
        color: '#817B70',
        fontSize: 12,
        textAlign: 'center',
    },
});
