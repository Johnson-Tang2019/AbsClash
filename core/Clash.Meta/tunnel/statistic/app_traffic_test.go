package statistic

import (
	"net"
	"net/netip"
	"testing"

	C "github.com/metacubex/mihomo/constant"
)

type trafficConn struct {
	C.Conn
	chain C.Chain
}

func (c trafficConn) RemoteDestination() string   { return "" }
func (c trafficConn) Chains() C.Chain             { return c.chain }
func (c trafficConn) ProviderChains() C.Chain     { return nil }
func (c trafficConn) Write(b []byte) (int, error) { return len(b), nil }
func (c trafficConn) Close() error                { return nil }

type trafficPacketConn struct {
	C.PacketConn
}

func (trafficPacketConn) RemoteDestination() string                 { return "" }
func (trafficPacketConn) Chains() C.Chain                           { return C.Chain{"proxy"} }
func (trafficPacketConn) ProviderChains() C.Chain                   { return nil }
func (trafficPacketConn) WriteTo(b []byte, _ net.Addr) (int, error) { return len(b), nil }
func (trafficPacketConn) WaitReadFrom() ([]byte, func(), net.Addr, error) {
	return []byte{1, 2, 3}, func() {}, nil, nil
}
func (trafficPacketConn) Close() error { return nil }

func TestApplicationTrafficCountsClosedTunnels(t *testing.T) {
	before := ResolveApplicationTrafficPackage
	t.Cleanup(func() { ResolveApplicationTrafficPackage = before })
	var lookups int
	ResolveApplicationTrafficPackage = func(metadata *C.Metadata) string {
		lookups++
		return metadata.Process
	}
	m := new(Manager)
	proxy := trafficConn{chain: C.Chain{"proxy"}}
	app := &C.Metadata{Type: C.TUN, Process: "example.app"}
	tcp := NewTCPTracker(proxy, m, app, nil, 4, 0, true)
	if _, err := tcp.Write([]byte{1, 2}); err != nil {
		t.Fatal(err)
	}
	_, accounting := tcp.UnwrapReader()
	accounting[0](7)
	_ = tcp.Close()

	udp := NewUDPTracker(trafficPacketConn{}, m, &C.Metadata{Type: C.TUN}, nil, 0, 0, true)
	_, _ = udp.WriteTo([]byte{1}, nil)
	_, put, _, _ := udp.WaitReadFrom()
	put()
	_ = udp.Close()

	direct := NewTCPTracker(trafficConn{chain: C.Chain{"DIRECT"}}, m, app, nil, 100, 100, true)
	_ = direct.Close()
	inner := NewTCPTracker(proxy, m, &C.Metadata{Type: C.INNER}, nil, 100, 100, true)
	_ = inner.Close()
	ignored := NewTCPTracker(proxy, m, app, nil, 100, 100, false)
	_ = ignored.Close()

	rows := make(map[string]ApplicationTraffic)
	for _, row := range m.ApplicationTraffic() {
		rows[row.PackageName] = row
	}
	if lookups != 2 || len(rows) != 2 ||
		rows["example.app"] != (ApplicationTraffic{PackageName: "example.app", Upload: 6, Download: 7}) ||
		rows[""] != (ApplicationTraffic{Upload: 1, Download: 3}) {
		t.Fatalf("rows=%+v lookups=%d", rows, lookups)
	}
}

func TestWindowsApplicationTrafficInbound(t *testing.T) {
	loopback := netip.MustParseAddr("::ffff:127.0.0.1")
	remote := netip.MustParseAddr("192.0.2.10")
	for _, test := range []struct {
		kind    C.Type
		source  netip.Addr
		windows bool
		want    bool
	}{
		{C.TUN, remote, true, true},
		{C.HTTP, loopback, true, true},
		{C.SOCKS5, loopback, true, true},
		{C.SOCKS5, remote, true, false},
		{C.INNER, loopback, true, false},
		{C.HTTP, loopback, false, false},
	} {
		if got := applicationTrafficInbound(&C.Metadata{Type: test.kind, SrcIP: test.source}, test.windows); got != test.want {
			t.Errorf("type=%v source=%v windows=%v: got %v, want %v", test.kind, test.source, test.windows, got, test.want)
		}
	}
}
