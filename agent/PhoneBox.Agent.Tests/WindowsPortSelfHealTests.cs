using Microsoft.Extensions.Logging;
using Xunit;

public sealed class WindowsPortSelfHealTests
{
    [Fact]
    public void ParsePortProxyRulesExtractsListenAddressAndPort()
    {
        const string sample = """
            Listen on ipv4:             Connect to ipv4:

            Address         Port        Address         Port
            --------------- ----------  --------------- ----------
            0.0.0.0         8767        127.0.0.1       8765
            192.168.1.109   8765        127.0.0.1       8765
            127.0.0.1       9000        127.0.0.1       9001
            """;

        var rules = Program.ParsePortProxyRules(sample);

        Assert.Equal(3, rules.Count);
        Assert.Equal(("0.0.0.0", 8767), rules[0]);
        Assert.Equal(("192.168.1.109", 8765), rules[1]);
        Assert.Equal(("127.0.0.1", 9000), rules[2]);
    }

    [Fact]
    public void EnsureWindowsPortsReadyDeletesConflictingProxiesAndSkipsExistingFirewallRule()
    {
        var calls = new List<string[]>();
        var notices = Program.EnsureWindowsPortsReady(8765, 8767, args =>
        {
            calls.Add(args);
            if (args[0] == "interface" && args[2] == "show")
            {
                return (0, """
                    Address         Port        Address         Port
                    --------------- ----------  --------------- ----------
                    0.0.0.0         8767        127.0.0.1       8765
                    192.168.1.109   8765        127.0.0.1       8765
                    127.0.0.1       9000        127.0.0.1       9001
                    """);
            }
            if (args[0] == "interface" && args[2] == "delete")
                return (0, "");
            if (args[0] == "advfirewall" && args[2] == "show")
                return (0, "Rule Name: PhoneBoxLite Kiosk 8767");
            return (1, "unexpected");
        });

        Assert.Equal(4, calls.Count);
        Assert.Contains(calls, c => c.SequenceEqual(["interface", "portproxy", "delete", "v4tov4", "listenport=8767", "listenaddress=0.0.0.0"]));
        Assert.Contains(calls, c => c.SequenceEqual(["interface", "portproxy", "delete", "v4tov4", "listenport=8765", "listenaddress=192.168.1.109"]));
        Assert.DoesNotContain(calls, c => c.Contains("listenport=9000"));
        Assert.DoesNotContain(calls, c => c[0] == "advfirewall" && c[2] == "add");
        Assert.Equal(2, notices.Count);
        Assert.All(notices, n => Assert.Equal(LogLevel.Information, n.Level));
    }

    [Fact]
    public void EnsureWindowsPortsReadyWarnsOnElevationRequiredAndAttemptsFirewallSilently()
    {
        var calls = new List<string[]>();
        var notices = Program.EnsureWindowsPortsReady(8765, 8767, args =>
        {
            calls.Add(args);
            if (args[0] == "interface" && args[2] == "show")
                return (0, "0.0.0.0 8767 127.0.0.1 8765");
            if (args[0] == "interface" && args[2] == "delete")
                return (1, "The requested operation requires elevation (Run as administrator).");
            if (args[0] == "advfirewall" && args[2] == "show")
                return (1, "No rules match the specified criteria.");
            if (args[0] == "advfirewall" && args[2] == "add")
                return (1, "The requested operation requires elevation (Run as administrator).");
            return (1, "unexpected");
        });

        Assert.Contains(calls, c => c.SequenceEqual([
            "advfirewall", "firewall", "add", "rule",
            "name=PhoneBoxLite Kiosk 8767", "dir=in", "action=allow", "protocol=TCP", "localport=8767", "profile=any",
        ]));
        var warning = Assert.Single(notices);
        Assert.Equal(LogLevel.Warning, warning.Level);
        Assert.Contains("listenport=8767", warning.Message);
        Assert.Contains("Administrator", warning.Message);
    }
}
