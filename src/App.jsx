import { Routes, Route } from 'react-router-dom'
import { OfflineProvider } from './context/OfflineContext'
import { PlayerProvider } from './context/PlayerContext'
import Layout from './components/Layout'
import Home from './pages/Home'
import Album from './pages/Album'
import VirtualCollection from './pages/VirtualCollection'
import Search from './pages/Search'
import Downloads from './pages/Downloads'
import About from './pages/About'

function App() {
  return (
    <OfflineProvider>
      <PlayerProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/album/:albumId" element={<Album />} />
            <Route path="/collection/:collectionId" element={<VirtualCollection />} />
            <Route path="/search" element={<Search />} />
            <Route path="/downloads" element={<Downloads />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </Layout>
      </PlayerProvider>
    </OfflineProvider>
  )
}

export default App
