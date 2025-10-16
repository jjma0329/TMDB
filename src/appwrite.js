import { Client, Databases, ID, Query } from 'appwrite';

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID;
const TABLE_ID = import.meta.env.VITE_APPWRITE_TABLE_ID;
const PROJECT_ID = import.meta.env.VITE_APPWRITE_PROJECT_ID;

const client = new Client()
    .setEndpoint('https://cloud.appwrite.io/v1')
    .setProject(PROJECT_ID);

const databases = new Databases(client);

export const updateSearchCount = async (searchTerm, movie) => {
    try {
        // 1. Check if search term already exists
        const result = await databases.listDocuments(
            DATABASE_ID,
            TABLE_ID,
            [Query.equal('searchTerm', searchTerm)]
        );

        // 2. If it exists, update count
        if (result.documents.length > 0) {
            const doc = result.documents[0];
            await databases.updateDocument(
                DATABASE_ID,
                TABLE_ID,
                doc.$id,
                { count: doc.count + 1 }
            );
        } else {
            // 3. If it doesn’t exist, create new document
            await databases.createDocument(
                DATABASE_ID,
                TABLE_ID,
                ID.unique(),
                {
                    searchTerm,
                    count: 1,
                    movie_id: movie?.id || null,
                    poster_url: movie?.poster_path
                        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                        : null,
                }
            );
        }
    } catch (error) {
        console.error('Error updating search count:', error);
    }
};

export const getTrendingMovies = async (movieId) => {
    try {
        const result = await database.listDocuments(DATABASE_ID, TABLE_ID, [
            Query.limit(5),
            Query.orderDesc('count')
        ])

        return result.documents;
    } catch (error) {
        console.log(error);
    }
}
