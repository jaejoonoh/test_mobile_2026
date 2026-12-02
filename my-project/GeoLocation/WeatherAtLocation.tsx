import { useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  TextInput,
  Button,
  ActivityIndicator,
  Keyboard,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import MapView, { Marker, Polygon } from "react-native-maps";
import styles from "../styles";

// Expo는 EXPO_PUBLIC_ 접두사가 붙은 환경 변수만 앱 코드에 노출함
const APPLICATION_KEY = process.env.EXPO_PUBLIC_WEATHER_API_KEY;

type Weather = { temp: string; desc: string; icon: string; name: string };
type LatLng = { latitude: number; longitude: number };

// 중심 좌표 주위로 육망성(정삼각형 2개를 겹친 모양) 좌표를 생성
function makeHexagram(center: LatLng, radius = 0.002): LatLng[][] {
  const lngScale = 1 / Math.cos((center.latitude * Math.PI) / 180);
  const triangle = (startAngle: number): LatLng[] =>
    [0, 1, 2].map((i) => {
      const angle = startAngle + (i * 2 * Math.PI) / 3;
      return {
        latitude: center.latitude + radius * Math.sin(angle),
        longitude: center.longitude + radius * Math.cos(angle) * lngScale,
      };
    });
  return [triangle(Math.PI / 2), triangle(-Math.PI / 2)];
}

export default function WeatherAtLocation() {
  const mapRef = useRef<MapView>(null);
  const [latText, setLatText] = useState("37.5665");
  const [lngText, setLngText] = useState("126.9780");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [star, setStar] = useState<LatLng[][]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const check = async () => {
    Keyboard.dismiss();
    const latitude = Number(latText);
    const longitude = Number(lngText);

    // 입력값 검증: 숫자인지, 범위 안인지 확인
    if (latText.trim() === "" || Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
      setError("Latitude는 -90 ~ 90 사이의 숫자여야 합니다.");
      return;
    }
    if (lngText.trim() === "" || Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      setError("Longitude는 -180 ~ 180 사이의 숫자여야 합니다.");
      return;
    }

    setError("");

    // 날씨 조회 결과와 상관없이 입력한 위치로 지도를 이동하고 마커와 육망성을 표시
    const coords = { latitude, longitude };
    setPosition(coords);
    setStar(makeHexagram(coords));
    mapRef.current?.animateCamera({ center: coords, zoom: 14 }, { duration: 500 });

    setLoading(true);
    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${APPLICATION_KEY}&units=metric`
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message ?? `HTTP ${response.status}`);
      }
      setWeather({
        temp: String(result.main.temp),
        desc: result.weather[0].main,
        icon: result.weather[0].icon,
        name: result.name || "(unknown)",
      });
    } catch (err) {
      setWeather(null);
      setError(`날씨 조회 실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={{ flexDirection: "row", alignSelf: "stretch", marginHorizontal: 30, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.textInputLabel}>Latitude</Text>
          <TextInput
            style={styles.textInput}
            value={latText}
            onChangeText={setLatText}
            placeholder="예: 37.5665"
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.textInputLabel}>Longitude</Text>
          <TextInput
            style={styles.textInput}
            value={lngText}
            onChangeText={setLngText}
            placeholder="예: 126.9780"
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
            onSubmitEditing={check}
          />
        </View>
      </View>

      <View style={{ marginTop: 10 }}>
        <Button title="Check" onPress={check} disabled={loading} />
      </View>

      <View style={{ minHeight: 110, alignItems: "center", justifyContent: "center" }}>
        {loading ? (
          <ActivityIndicator />
        ) : error ? (
          <Text style={{ color: "firebrick" }}>{error}</Text>
        ) : weather ? (
          <>
            <Text>City: {weather.name}</Text>
            <Text>Temperature: {weather.temp} °C</Text>
            <Text>Description: {weather.desc}</Text>
            <Image
              source={{ uri: `https://openweathermap.org/img/wn/${weather.icon}@2x.png` }}
              style={{ width: 50, height: 50 }}
              accessibilityLabel="Weather icon"
            />
          </>
        ) : (
          <Text>위도와 경도를 입력하고 Check를 누르세요.</Text>
        )}
      </View>

      <MapView ref={mapRef} style={[styles.mapView, { height: 350, marginTop: 0 }]}>
        {position && <Marker coordinate={position} title={weather?.name} />}
        {star.map((triangle, i) => (
          <Polygon
            key={i}
            coordinates={triangle}
            strokeColor="gold"
            strokeWidth={4}
            fillColor="rgba(255, 215, 0, 0.25)"
          />
        ))}
      </MapView>
    </View>
  );
}
