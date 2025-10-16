// React imports
import React, { useEffect, useState } from 'react';
// Reusable components
import Search from './components/Search.jsx';
import Spinner from './components/Spinner.jsx';
import MovieCard from './components/MovieCard.jsx';
// Debounce hook (from react-use) — delays updating a value until user stops typing
import { useDebounce } from 'react-use';
// Appwrite helper functions
import { getTrendingMovies, updateSearchCount } from './appwrite.js';

// ====================
// TMDB (The Movie Database) API CONFIGURATION
// ====================

// Base URL for TMDB API
const API_BASE_URL = 'https://api.themoviedb.org/3/';

// Your API key, stored securely in .env.local as VITE_TMDB_API_KEY
// Note: Variables prefixed with "VITE_" are automatically exposed by Vite
const API_KEY = import.meta.env.VITE_TMDB_API_KEY;

// Reusable fetch options for TMDB requests
const API_OPTIONS = {
    method: 'GET',
    headers: {
        accept: 'application/json',
        // For TMDB v4, Authorization header must include "Bearer <API_KEY>"
        Authorization: `Bearer ${API_KEY}`,
    },
};

// ====================
// MAIN APP COMPONENT
// ====================

const App = () => {
    // ----- REACT STATE VARIABLES -----

    // User's current search term from input box
    const [searchTerm, setSearchTerm] = useState('');

    // Error message to show if something goes wrong (e.g., bad API request)
    const [errorMessage, setErrorMessage] = useState('');

    // List of movies returned from TMDB API search
    const [movieList, setMovieList] = useState([]);

    // List of trending movies fetched from Appwrite (based on search count)
    const [trendingMovies, setTrendingMovies] = useState([]);

    // Flag to show/hide spinner while fetching
    const [isLoading, setIsLoading] = useState(false);

    // Stores the search term after debounce delay (so we don’t fetch on every keystroke)
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

    // ----- DEBOUNCE SETUP -----
    // This waits 500ms after the user stops typing before updating `debouncedSearchTerm`
    // Prevents excessive API calls while typing
    useDebounce(() => setDebouncedSearchTerm(searchTerm), 500, [searchTerm]);

    // ====================
    // FETCH MOVIES FROM TMDB
    // ====================
    const fetchMovies = async (query = '') => {
        // Start loading state and reset any prior error message
        setIsLoading(true);
        setErrorMessage('');

        try {
            // Determine which endpoint to use:
            // - If user typed a query → use TMDB "search" endpoint
            // - Otherwise → use TMDB "discover" endpoint for popular movies
            const endpoint = query
                ? `${API_BASE_URL}search/movie?query=${encodeURIComponent(query)}`
                : `${API_BASE_URL}discover/movie?sort_by=popularity.desc`;

            console.log('Fetching:', endpoint);

            // Perform the API request
            const response = await fetch(endpoint, API_OPTIONS);

            // If response not OK (e.g., 404/500), throw error for catch block
            if (!response.ok) {
                throw new Error('Could not find movie data');
            }

            // Parse JSON response
            const data = await response.json();

            // If TMDB returns no results, show friendly error
            if (!data.results || data.results.length === 0) {
                setErrorMessage('No movies found.');
                setMovieList([]);
                return;
            }

            // Successfully received movie data
            setMovieList(data.results);

            // Update Appwrite database with search stats
            // Only trigger when there is an actual query (not on initial load)
            if (query) {
                // Pass first movie result to associate poster image with the search term
                await updateSearchCount(query, data.results[0]);
            }
        } catch (error) {
            // Handle any fetch or network errors
            console.error('Error fetching movies:', error);
            setErrorMessage('Error fetching movies, please try again.');
        } finally {
            // Always stop spinner, even if request failed
            setIsLoading(false);
        }
    };

    // ====================
    // FETCH TRENDING MOVIES FROM APPWRITE
    // ====================
    const loadTrendingMovies = async () => {
        try {
            // Get list of most searched movies from Appwrite database
            const movies = await getTrendingMovies();

            // Save in state for rendering
            setTrendingMovies(movies);
        } catch (error) {
            // Log any Appwrite-related errors
            console.error('Error fetching trending movies:', error);
        }
    };

    // ====================
    // REACT EFFECTS
    // ====================

    // Effect 1: Re-fetch movies whenever the debounced search term changes
    useEffect(() => {
        fetchMovies(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    // Effect 2: Load trending movies on initial page mount
    useEffect(() => {
        loadTrendingMovies();
    }, []);

    // ====================
    // JSX RENDERING
    // ====================
    return (
        <main>
            {/* Background pattern layer */}
            <div className="pattern"></div>

            <div className="wrapper">
                {/* ==================== HEADER ==================== */}
                <header>
                    {/* Hero banner image */}
                    <img src="./hero.png" alt="Hero Banner" />
                    <h1>
                        Find <span className="text-gradient">Movies</span> you will enjoy without the hassle
                    </h1>

                    {/* Search component (passes state and set function as props) */}
                    <Search searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
                </header>

                {/* ==================== TRENDING MOVIES SECTION ==================== */}
                {/* Only render this section if we actually have trending data */}
                {trendingMovies.length > 0 && (
                    <section className="trending">
                        <h2>Trending Movies</h2>
                        <ul>
                            {/* Iterate through trending movies from Appwrite */}
                            {trendingMovies.map((movie, index) => (
                                <li key={movie.$id || index}>
                                    {/* Ranking number */}
                                    <p>{index + 1}</p>

                                    {/* Poster (check to avoid broken image tag) */}
                                    {movie.poster_url && (
                                        <img
                                            src={movie.poster_url}
                                            alt={movie.searchTerm || 'Movie Poster'}
                                            loading="lazy"
                                        />
                                    )}

                                    {/* Search term (name stored in Appwrite) */}
                                    <p>{movie.searchTerm}</p>

                                    {/* Display how many times this term was searched */}
                                    <p className="text-sm text-gray-500">Searches: {movie.count}</p>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {/* ==================== ALL MOVIES SECTION ==================== */}
                <section className="all-movies">
                    <h2>All Movies</h2>

                    {/* Conditional rendering based on loading, error, or movie list */}
                    {isLoading ? (
                        // Show spinner while waiting for TMDB results
                        <Spinner />
                    ) : errorMessage ? (
                        // Show any fetch errors in red text
                        <p className="text-red-500">{errorMessage}</p>
                    ) : (
                        // Otherwise, show all movie results
                        <ul>
                            {movieList.map((movie) => (
                                <MovieCard key={movie.id} movie={movie} />
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </main>
    );
};

// Export the component as default so Vite can render it as the main app
export default App;
