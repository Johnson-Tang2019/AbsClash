package core

import (
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"

	C "github.com/metacubex/mihomo/constant"
	"github.com/metacubex/mihomo/tunnel/statistic"
)

func TestWindowsTrafficAttributionFindsLoopbackOwner(t *testing.T) {
	listener, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = listener.Close() })
	connection, err := net.DialTCP("tcp4", nil, listener.Addr().(*net.TCPAddr))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = connection.Close() })

	local := connection.LocalAddr().(*net.TCPAddr).AddrPort()
	executable, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	metadata := &C.Metadata{NetWork: C.TCP, SrcIP: local.Addr(), SrcPort: local.Port()}
	if got, want := statistic.ResolveApplicationTrafficPackage(metadata), strings.ToLower(filepath.Clean(executable)); got != want {
		t.Fatalf("loopback owner = %q, want %q", got, want)
	}
	if metadata.ProcessPath != "" {
		t.Fatalf("traffic lookup modified routing metadata: %q", metadata.ProcessPath)
	}
}
